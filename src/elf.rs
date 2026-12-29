//! Bounded ELF inspection. Only program headers and optional dynamic strings
//! are read. Section tables and loading/executing the library are unnecessary.
use serde::Serialize;
const PAGE: u64 = 16 * 1024;

#[derive(Serialize, Debug)]
pub struct Segment {
    pub offset: u64,
    pub address: u64,
    pub file_size: u64,
    pub memory_size: u64,
    pub align: u64,
    pub flags: String,
    pub aligned: bool,
}

#[derive(Serialize, Debug)]
pub struct Elf {
    pub bits: u8,
    pub machine: u16,
    pub arch: &'static str,
    pub abi_matches: Option<bool>,
    pub loads: Vec<Segment>,
    pub aligned: bool,
    pub soname: Option<String>,
    pub needed: Vec<String>,
    pub dynamic_complete: bool,
}

struct Image<'a> {
    data: &'a [u8],
    is64: bool,
}
impl Image<'_> {
    fn num(&self, at: usize, n: usize) -> Option<u64> {
        let mut raw = [0; 8];
        raw[..n].copy_from_slice(self.data.get(at..)?.get(..n)?);
        Some(u64::from_le_bytes(raw))
    }
    fn word(&self, at: usize) -> Option<u64> {
        self.num(at, if self.is64 { 8 } else { 4 })
    }

    fn dynamic(
        &self,
        range: (u64, u64),
        loads: &[Segment],
    ) -> Option<(Option<String>, Vec<String>)> {
        let width = if self.is64 { 8 } else { 4 };
        let start = usize::try_from(range.0).ok()?;
        let size = usize::try_from(range.1).ok()?;
        let mut strings = None;
        let mut length = None;
        let mut refs = Vec::new();
        let mut ended = false;
        for at in (start..start.checked_add(size)?)
            .step_by(width * 2)
            .take(4096)
        {
            let tag = self.word(at)?;
            if tag == 0 {
                ended = true;
                break;
            }
            let val = self.word(at.checked_add(width)?)?;
            match tag {
                5 => strings = Some(val),
                10 => length = Some(val),
                1 | 14 if refs.len() < 128 => refs.push((tag, val)),
                1 | 14 => return None,
                _ => {}
            }
        }
        if !ended {
            return None;
        }
        if refs.is_empty() {
            return Some((None, vec![]));
        }
        let addr = strings?;
        let len = length?;
        let table = loads.iter().find_map(|s| {
            let delta = addr.checked_sub(s.address)?;
            if delta.checked_add(len)? > s.file_size {
                return None;
            }
            s.offset.checked_add(delta)
        })?;
        let mut soname = None;
        let mut needed = Vec::new();
        // Multiple DT_NEEDED entries can point at the same long string.
        let mut string_budget = 8192usize;
        for (tag, idx) in refs {
            let remain = len.checked_sub(idx)?.min(512);
            let pos = usize::try_from(table.checked_add(idx)?).ok()?;
            let tail = self.data.get(pos..)?;
            let end = tail.iter().take(remain as usize).position(|&c| c == 0)?;
            string_budget = string_budget.checked_sub(end)?;
            let name = std::str::from_utf8(&tail[..end]).ok()?.to_string();
            if tag == 14 {
                soname = Some(name)
            } else {
                needed.push(name)
            }
        }
        Some((soname, needed))
    }
}
pub fn parse(data: &[u8], size: u64, abi: Option<&str>) -> Option<Elf> {
    if data.get(..4)? != b"\x7fELF" || data.get(5..7)? != [1, 1] {
        return None;
    }
    let is64 = match data[4] {
        1 => false,
        2 => true,
        _ => return None,
    };
    let b = Image { data, is64 };
    if b.num(16, 2)? != 3 || b.num(20, 4)? != 1 {
        return None;
    }
    let machine = b.num(18, 2)? as u16;
    let bits = if is64 { 64 } else { 32 };
    let arch = match (machine, bits) {
        (183, 64) => "arm64-v8a",
        (40, 32) => "armeabi-v7a",
        (62, 64) => "x86_64",
        (3, 32) => "x86",
        (243, 64) => "riscv64",
        (8, 32) => "mips",
        (8, 64) => "mips64",
        _ => "unknown",
    };
    let abi_matches =
        abi.map(|a| arch != "unknown" && (a == arch || (a == "armeabi" && arch == "armeabi-v7a")));
    let (header, step, offset, entry) = if is64 {
        (64, 56, 32, 54)
    } else {
        (52, 32, 28, 42)
    };
    let start = usize::try_from(b.word(offset)?).ok()?;
    let count = b.num(entry + 2, 2)? as usize;
    if b.num(entry - 2, 2)? != header as u64
        || start < header
        || b.num(entry, 2)? != step as u64
        || count == 0
        || count > 256
    {
        return None;
    }
    data.get(start..)?.get(..count * step)?;
    let mut loads = vec![];
    let mut dynamic = None;
    for i in 0..count {
        let p = start + i * step;
        let tag = b.num(p, 4)?;
        if tag != 1 && tag != 2 {
            continue;
        }
        let offset = b.word(p + if is64 { 8 } else { 4 })?;
        let file_size = b.word(p + if is64 { 32 } else { 16 })?;
        if offset.checked_add(file_size)? > size {
            return None;
        }
        if tag == 2 {
            dynamic = Some((offset, file_size));
            continue;
        }
        let address = b.word(p + if is64 { 16 } else { 8 })?;
        let memory_size = b.word(p + if is64 { 40 } else { 20 })?;
        if file_size > memory_size || address.checked_add(memory_size).is_none() {
            return None;
        }
        let align = b.word(p + if is64 { 48 } else { 28 })?;
        let perm = b.num(p + if is64 { 4 } else { 24 }, 4)?;
        let flags = [(4, 'R'), (2, 'W'), (1, 'X')]
            .into_iter()
            .map(|(bit, ch)| if perm & bit != 0 { ch } else { '-' })
            .collect();
        let aligned = align >= PAGE && align.is_power_of_two() && offset % align == address % align;
        loads.push(Segment {
            offset,
            address,
            file_size,
            memory_size,
            align,
            flags,
            aligned,
        });
    }
    if loads.is_empty() {
        return None;
    }
    let aligned = loads.iter().all(|s| s.aligned);
    let strings = dynamic.map_or(Some((None, vec![])), |r| b.dynamic(r, &loads));
    let dynamic_complete = strings.is_some();
    let (soname, needed) = strings.unwrap_or_default();
    Some(Elf {
        bits,
        machine,
        arch,
        abi_matches,
        loads,
        aligned,
        soname,
        needed,
        dynamic_complete,
    })
}
