//! File sizes are ZIP payload bytes. Headers, padding, directories and signing
//! data are charged to overhead so the breakdown always reconciles to the APK.
use crate::{MIB, Result, elf, package};
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::{
    collections::BTreeMap,
    io::{Cursor, Read},
};
use zip::{CompressionMethod, ZipArchive};

#[derive(Serialize, Default)]
pub struct Bucket {
    pub count: usize,
    pub packed: u64,
    pub expanded: u64,
}
impl Bucket {
    fn add(&mut self, e: &Entry) -> Result<()> {
        self.count += 1;
        self.packed = self.packed.checked_add(e.packed).ok_or("Size overflow")?;
        self.expanded = self
            .expanded
            .checked_add(e.expanded)
            .ok_or("Size overflow")?;
        if self.expanded > 9_007_199_254_740_991 {
            return Err("Size overflow".into());
        }
        Ok(())
    }
}
#[derive(Serialize)]
pub struct Entry {
    pub path: String,
    pub kind: &'static str,
    pub packed: u64,
    pub expanded: u64,
    pub stored: bool,
}
#[derive(Serialize)]
pub struct Library {
    pub entry: usize,
    pub abi: Option<String>,
    pub data_offset: u64,
    pub zip_aligned: Option<bool>,
    pub elf: Option<elf::Elf>,
    pub status: &'static str,
    pub issue: Option<&'static str>,
}
#[derive(Serialize, Default)]
pub struct Layout {
    pub bytes: u64,
    pub overhead: u64,
    pub payload: Bucket,
    pub categories: BTreeMap<&'static str, Bucket>,
    pub abis: BTreeMap<String, Bucket>,
    pub entries: Vec<Entry>,
    pub libraries: Vec<Library>,
    pub duplicates: Vec<Vec<usize>>,
    pub duplicate_skips: usize,
    pub extract_native_libs: Option<String>,
    pub status: &'static str,
}

fn category(path: &str) -> &'static str {
    if path.ends_with(".so") {
        "native"
    } else if path.ends_with(".dex") {
        "bytecode"
    } else if path == "resources.arsc" || path.starts_with("res/") {
        "resources"
    } else if path.starts_with("assets/") {
        "assets"
    } else if path == "AndroidManifest.xml" {
        "manifestFile"
    } else if path.starts_with("META-INF/") {
        "metaFiles"
    } else {
        "otherFiles"
    }
}

type Archive<'a> = ZipArchive<Cursor<&'a [u8]>>;
fn library(
    data: &[u8],
    zip: &mut Archive,
    index: usize,
    entry: &Entry,
    offset: u64,
    abi: Option<&str>,
    budget: &mut usize,
) -> Option<elf::Elf> {
    if entry.stored {
        if entry.expanded != entry.packed {
            return None;
        }
        let slice = data
            .get(usize::try_from(offset).ok()?..)?
            .get(..usize::try_from(entry.packed).ok()?)?;
        return elf::parse(slice, entry.expanded, abi);
    }
    // A bounded prefix normally includes the entire program header table. A
    // missing dynamic string table must not erase otherwise valid LOAD evidence.
    let max = entry.expanded.min((16 * MIB).min(*budget) as u64);
    if max == 0 {
        return None;
    }
    *budget -= max as usize;
    let mut bytes = Vec::new();
    zip.by_index(index)
        .ok()?
        .take(max + 1)
        .read_to_end(&mut bytes)
        .ok()?;
    if (bytes.len() as u64) < max || bytes.len() as u64 > entry.expanded {
        return None;
    }
    elf::parse(&bytes, entry.expanded, abi)
}

fn fingerprint(zip: &mut Archive, index: usize, expected: u64) -> Option<[u8; 32]> {
    let mut file = zip.by_index(index).ok()?.take(expected + 1);
    let mut hash = Sha256::new();
    let mut buf = [0; 16384];
    let mut read = 0;
    loop {
        let n = file.read(&mut buf).ok()?;
        if n == 0 {
            break;
        }
        hash.update(&buf[..n]);
        read += n as u64;
    }
    (read == expected).then(|| hash.finalize().into())
}

pub fn analyze(data: &[u8]) -> Result<Layout> {
    if data.len() > 512 * MIB {
        return Err("Input size limit exceeded".into());
    }
    let mut zip = ZipArchive::new(Cursor::new(data)).map_err(|_| "Invalid archive")?;
    if zip.len() > 100_000 {
        return Err("Archive entry limit exceeded".into());
    }
    let mut out = Layout {
        bytes: data.len() as u64,
        ..Default::default()
    };
    out.extract_native_libs = package::manifest(&mut zip, false)
        .and_then(|m| m["extractNativeLibs"].as_str().map(str::to_owned));
    let no_extract = matches!(out.extract_native_libs.as_deref(), Some("false" | "0"));
    let mut candidates: BTreeMap<(u64, u32), Vec<(usize, usize)>> = BTreeMap::new();
    let mut budget = 128 * MIB;
    let mut names_budget = 8 * MIB;
    let mut ranges = vec![];
    let directory = zip.central_directory_start();
    for index in 0..zip.len() {
        let raw = zip.by_index_raw(index).map_err(|_| "Invalid ZIP entry")?;
        if raw.is_dir() {
            continue;
        }
        let path = raw.name().to_string();
        names_budget = names_budget
            .checked_sub(path.len())
            .ok_or("Archive path limit exceeded")?;
        let e = Entry {
            kind: category(&path),
            path,
            packed: raw.compressed_size(),
            expanded: raw.size(),
            stored: raw.compression() == CompressionMethod::Stored,
        };
        let offset = raw.data_start();
        let end = offset
            .checked_add(e.packed)
            .filter(|v| *v <= directory)
            .ok_or("Invalid ZIP data range")?;
        if e.packed > 0 {
            ranges.push((offset, end))
        }
        let id = out.entries.len();
        if e.expanded > 0 {
            candidates
                .entry((e.expanded, raw.crc32()))
                .or_default()
                .push((id, index))
        }
        let encrypted = raw.encrypted();
        drop(raw);
        out.payload.add(&e)?;
        out.categories.entry(e.kind).or_default().add(&e)?;
        if e.kind == "native" {
            if out.libraries.len() >= 2048 {
                return Err("Native library limit exceeded".into());
            }
            let abi = e
                .path
                .strip_prefix("lib/")
                .and_then(|s| s.split_once('/'))
                .filter(|(a, n)| !a.is_empty() && !n.contains('/'))
                .map(|(a, _)| a);
            if let Some(a) = abi {
                out.abis.entry(a.into()).or_default().add(&e)?
            }
            let elf = if encrypted {
                None
            } else {
                library(data, &mut zip, index, &e, offset, abi, &mut budget)
            };
            let zip_aligned = e.stored.then_some(offset % 16384 == 0);
            let (status, issue) = match (abi, &elf) {
                (None, _) => ("outside", Some("outside")),
                (_, None) => ("unknown", Some("badElf")),
                (_, Some(h)) if h.abi_matches != Some(true) => ("unknown", Some("wrongAbi")),
                (Some("arm64-v8a" | "x86_64"), Some(h)) => {
                    if !h.aligned {
                        ("fail", Some("elfFail"))
                    } else if zip_aligned == Some(false) {
                        ("fail", Some("zipFail"))
                    } else if !e.stored && no_extract {
                        ("fail", Some("compressedConflict"))
                    } else {
                        ("pass", None)
                    }
                }
                _ => ("otherAbi", Some("otherAbi")),
            };
            out.libraries.push(Library {
                entry: id,
                abi: abi.map(str::to_owned),
                data_offset: offset,
                zip_aligned,
                elf,
                status,
                issue,
            });
        }
        out.entries.push(e);
    }
    ranges.sort_unstable();
    if ranges.windows(2).any(|pair| pair[0].1 > pair[1].0) {
        return Err("Overlapping ZIP entries".into());
    }
    out.overhead = out
        .bytes
        .checked_sub(out.payload.packed)
        .ok_or("Invalid payload size")?;
    let any = |status| out.libraries.iter().any(|l| l.status == status);
    out.status = if any("fail") {
        "fail"
    } else if any("unknown") || any("outside") {
        "unknown"
    } else if any("pass") {
        "pass"
    } else if any("otherAbi") {
        "otherAbi"
    } else {
        "noLibs"
    };
    // CRC + size only nominate candidates. Confirm with a streaming digest.
    let mut left = 128 * MIB as u64;
    for ((size, _), group) in candidates.into_iter().filter(|(_, g)| g.len() > 1) {
        let mut by_digest = BTreeMap::<[u8; 32], Vec<usize>>::new();
        for (id, index) in group {
            if size > left {
                out.duplicate_skips += 1;
                continue;
            }
            left -= size;
            if let Some(hash) = fingerprint(&mut zip, index, size) {
                by_digest.entry(hash).or_default().push(id)
            } else {
                out.duplicate_skips += 1
            }
        }
        out.duplicates
            .extend(by_digest.into_values().filter(|g| g.len() > 1));
    }
    out.duplicates
        .sort_by_key(|g| std::cmp::Reverse(out.entries[g[0]].expanded));
    Ok(out)
}
