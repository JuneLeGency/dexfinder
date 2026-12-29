//! DEX offsets are bytes, except for instruction PCs and payload widths (16-bit units).
use crate::{Index, Kind, Result, Site};
use std::{borrow::Cow, collections::HashSet};

const BAD: &str = "Invalid or truncated DEX";
struct Bytes<'a>(&'a [u8]);
impl<'a> Bytes<'a> {
    fn slice(&self, off: usize, len: usize) -> Result<&'a [u8]> {
        self.0
            .get(off..)
            .and_then(|s| s.get(..len))
            .ok_or_else(|| BAD.into())
    }
    fn u16(&self, off: usize) -> Result<usize> {
        Ok(u16::from_le_bytes(self.slice(off, 2)?.try_into().unwrap()) as usize)
    }
    fn u32(&self, off: usize) -> Result<usize> {
        Ok(u32::from_le_bytes(self.slice(off, 4)?.try_into().unwrap()) as usize)
    }
    fn table(&self, header: usize, width: usize) -> Result<impl Iterator<Item = usize>> {
        let count = self.u32(header)?;
        let off = self.u32(header + 4)?;
        let len = count.checked_mul(width).ok_or(BAD)?;
        self.slice(off, len)?;
        if count > 4_000_000 {
            return Err("DEX table too large".into());
        }
        Ok((off..off + len).step_by(width))
    }
    fn leb(&self, off: &mut usize) -> Result<usize> {
        let mut n = 0;
        for i in 0..5 {
            let b = *self.0.get(*off).ok_or(BAD)?;
            *off += 1;
            if i == 4 && b > 15 {
                return Err(BAD.into());
            }
            n |= usize::from(b & 127) << (7 * i);
            if b < 128 {
                return Ok(n);
            }
        }
        Err(BAD.into())
    }
    fn string(&self, mut off: usize) -> Result<Cow<'a, str>> {
        let size = self.leb(&mut off)?;
        let tail = self.0.get(off..).ok_or(BAD)?;
        let len = tail
            .iter()
            .take(size.saturating_mul(3).saturating_add(1))
            .position(|&b| b == 0)
            .ok_or(BAD)?;
        let bytes = &tail[..len];
        Ok(cesu8::from_java_cesu8(bytes).unwrap_or_else(|_| String::from_utf8_lossy(bytes)))
    }
}

fn instructions(code: &[u8], mut emit: impl FnMut(Kind, usize, usize) -> Result<()>) -> Result<()> {
    let mut pc = 0;
    let n = code.len() / 2;
    while pc < n {
        let word = Bytes(&code[pc * 2..]);
        let op = word.0[0];
        let width = match op {
            0 => match word.0[1] {
                0 => 1,
                1 => 4 + 2 * word.u16(2)?,
                2 => 2 + 4 * word.u16(2)?,
                3 => {
                    let bytes = word.u16(2)?.checked_mul(word.u32(4)?).ok_or(BAD)?;
                    4 + bytes.div_ceil(2)
                }
                _ => return Err(BAD.into()),
            },
            0x18 => 5,
            0xfa | 0xfb => 4,
            0x03
            | 0x06
            | 0x09
            | 0x14
            | 0x17
            | 0x1b
            | 0x24..=0x26
            | 0x2a..=0x2c
            | 0x6e..=0x72
            | 0x74..=0x78
            | 0xfc
            | 0xfd => 3,
            0x02
            | 0x05
            | 0x08
            | 0x13
            | 0x15
            | 0x16
            | 0x19
            | 0x1a
            | 0x1c
            | 0x1f
            | 0x20
            | 0x22
            | 0x23
            | 0x29
            | 0x2d..=0x3d
            | 0x44..=0x6d
            | 0x90..=0xaf
            | 0xd0..=0xe2
            | 0xfe
            | 0xff => 2,
            _ => 1,
        };
        if width > n - pc {
            return Err(BAD.into());
        }
        match op {
            0x1a => emit(Kind::String, word.u16(2)?, pc)?,
            0x1b => emit(Kind::String, word.u32(2)?, pc)?,
            0x52..=0x6d => emit(Kind::Field, word.u16(2)?, pc)?,
            0x6e..=0x72 | 0x74..=0x78 | 0xfa | 0xfb => emit(Kind::Method, word.u16(2)?, pc)?,
            _ => {}
        }
        pc += width;
    }
    Ok(())
}
fn at<T>(v: &[T], i: usize) -> Result<&T> {
    v.get(i).ok_or_else(|| BAD.into())
}

pub fn scan(data: &[u8], name: &str, index: &mut Index) -> Result<()> {
    let b = Bytes(data);
    if !matches!(
        b.slice(0, 8)?,
        b"dex\n035\0" | b"dex\n037\0" | b"dex\n038\0" | b"dex\n039\0" | b"dex\n040\0"
    ) {
        return Err("Expected DEX version 035 or 037–040".into());
    }
    if b.u32(32)? != data.len() || b.u32(36)? != 112 || b.u32(40)? != 0x12345678 {
        return Err(BAD.into());
    }
    // Bound repeated expansion through aliased offsets or unusually large signatures.
    let mut budget = data.len().saturating_mul(12);
    let mut charge = |n: usize| -> Result<()> {
        budget = budget
            .checked_sub(n)
            .ok_or("DEX expansion limit exceeded")?;
        Ok(())
    };
    let mut strings = Vec::new();
    for pos in b.table(56, 4)? {
        let s = b.string(b.u32(pos)?)?;
        charge(s.len())?;
        strings.push(index.intern(Kind::String, &s));
    }
    let mut types = Vec::new();
    for pos in b.table(64, 4)? {
        let ty = &index.symbols[*at(&strings, b.u32(pos)?)? as usize].raw;
        charge(ty.len())?;
        types.push(ty.clone());
        index.types.insert(ty.clone());
    }
    let mut protos = Vec::new();
    for pos in b.table(72, 12)? {
        let mut sig = "(".to_owned();
        let off = b.u32(pos + 8)?;
        if off != 0 {
            let count = b.u32(off)?;
            if count > 65535 {
                return Err(BAD.into());
            }
            for j in 0..count {
                let ty = at(&types, b.u16(off + 4 + j * 2)?)?;
                charge(ty.len() + 1)?;
                sig.push_str(ty);
            }
        }
        sig.push(')');
        let ret = at(&types, b.u32(pos + 4)?)?;
        charge(ret.len())?;
        sig.push_str(ret);
        protos.push(sig);
    }
    let mut members = |header, kind| -> Result<Vec<u32>> {
        let mut ids = Vec::new();
        for pos in b.table(header, 8)? {
            let class = at(&types, b.u16(pos)?)?;
            let name = &index.symbols[*at(&strings, b.u32(pos + 4)?)? as usize].raw;
            let ty = b.u16(pos + 2)?;
            let (sep, suffix) = if kind == Kind::Method {
                ("", at(&protos, ty)?.as_str())
            } else {
                (":", at(&types, ty)?.as_ref())
            };
            charge(class.len() + name.len() + suffix.len())?;
            ids.push(index.intern(kind, &format!("{class}->{name}{sep}{suffix}")));
        }
        Ok(ids)
    };
    let fields = members(80, Kind::Field)?;
    let methods = members(88, Kind::Method)?;
    let dex = index.files.len();
    let mut file = crate::DexFile {
        name: name.into(),
        bytes: data.len(),
        methods: methods.len(),
        method_ids: methods.len(),
        field_ids: fields.len(),
        embedded: crate::package::dex_number(name).is_none(),
        version: String::from_utf8_lossy(&data[4..7]).into_owned(),
        ..Default::default()
    };
    let mut seen = HashSet::new();
    for pos in b.table(96, 32)? {
        let class = at(&types, b.u32(pos)?)?;
        file.classes += 1;
        let mut off = b.u32(pos + 24)?;
        if off == 0 {
            continue;
        }
        if !seen.insert(off) {
            return Err(BAD.into());
        }
        let (sf, ifields, direct, virt) = (
            b.leb(&mut off)?,
            b.leb(&mut off)?,
            b.leb(&mut off)?,
            b.leb(&mut off)?,
        );
        for count in [sf, ifields, direct, virt] {
            if count > 65536 {
                return Err(BAD.into());
            }
        }
        charge(sf + ifields + direct + virt)?;
        file.defined_methods += direct + virt;
        if direct + virt > 0 {
            file.by_class.push((class.clone(), direct + virt));
        }
        for _ in 0..sf + ifields {
            b.leb(&mut off)?;
            b.leb(&mut off)?;
        }
        for count in [direct, virt] {
            let mut mid = 0usize;
            for _ in 0..count {
                mid = mid.checked_add(b.leb(&mut off)?).ok_or(BAD)?;
                let caller = *at(&methods, mid)?;
                b.leb(&mut off)?;
                let code = b.leb(&mut off)?;
                if code == 0 {
                    continue;
                }
                file.methods_with_code += 1;
                b.slice(code, 16)?;
                let size = b.u32(code + 12)?.checked_mul(2).ok_or(BAD)?;
                charge(size)?;
                instructions(b.slice(code + 16, size)?, |kind, i, pc| {
                    let id = *at(
                        match kind {
                            Kind::Method => &methods,
                            Kind::Field => &fields,
                            Kind::String => &strings,
                        },
                        i,
                    )?;
                    if kind == Kind::Method {
                        file.invoke_sites += 1;
                    }
                    index.symbols[id as usize].sites.push(Site {
                        caller,
                        dex: dex as u32,
                        pc: pc as u32,
                    });
                    Ok(())
                })?;
            }
        }
    }
    index.files.push(file);
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn operands() {
        let words: [u16; 23] = [
            0x74, 42, 0, 0x52, 5, 0x6d, 6, 0x1b, 1, 1, 0x100, 1, 0, 0, 0x6e, 0, 0x300, 1, 2, 0,
            0x52, 0x1a, 8,
        ];
        let mut out = vec![];
        instructions(
            &words
                .into_iter()
                .flat_map(u16::to_le_bytes)
                .collect::<Vec<_>>(),
            |k, i, p| {
                out.push((k, i, p));
                Ok(())
            },
        )
        .unwrap();
        assert_eq!(
            out,
            [
                (Kind::Method, 42, 0),
                (Kind::Field, 5, 3),
                (Kind::Field, 6, 5),
                (Kind::String, 65537, 7),
                (Kind::String, 8, 21)
            ]
        );
    }
    #[test]
    fn malformed() {
        assert!(Bytes(&[255; 5]).leb(&mut 0).is_err());
        assert!(instructions(&[0x74, 0], |_, _, _| Ok(())).is_err());
        assert!(instructions(&[0, 3, 255, 255, 255, 255, 255, 255], |_, _, _| Ok(())).is_err());
    }
    #[test]
    fn modified_utf8() {
        assert_eq!(
            Bytes(&[3, 192, 128, 237, 160, 189, 237, 184, 128, 0])
                .string(0)
                .unwrap(),
            "\0😀"
        );
    }
}
