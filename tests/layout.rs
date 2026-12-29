use dexfinder_rs::layout::{Layout, analyze};
use std::io::{Cursor, Read, Write};
use zip::{CompressionMethod, ZipArchive, ZipWriter, write::SimpleFileOptions};
const DEMO: &[u8] = include_bytes!("../testdata/native-demo.apk");
fn fixture(path: &str) -> Vec<u8> {
    let mut zip = ZipArchive::new(Cursor::new(DEMO)).unwrap();
    let mut buf = vec![];
    zip.by_name(path).unwrap().read_to_end(&mut buf).unwrap();
    buf
}
fn single(path: &str, data: &[u8], store: bool, align: u16) -> Layout {
    let mut zip = ZipWriter::new(Cursor::new(vec![]));
    let options = SimpleFileOptions::default()
        .compression_method(if store {
            CompressionMethod::Stored
        } else {
            CompressionMethod::Deflated
        })
        .with_alignment(align);
    zip.start_file(path, options).unwrap();
    zip.write_all(data).unwrap();
    analyze(&zip.finish().unwrap().into_inner()).unwrap()
}
const MODERN: &str = "lib/arm64-v8a/libmodern.so";
const LEGACY: &str = "lib/arm64-v8a/liblegacy.so";
#[test]
fn independent_checks() {
    let data = fixture(MODERN);
    let ok = single(MODERN, &data, true, 16384);
    assert_eq!(ok.status, "pass");
    assert_eq!(ok.libraries[0].zip_aligned, Some(true));
    let bad = single(MODERN, &data, true, 4);
    assert_eq!(bad.status, "fail");
    assert_eq!(bad.libraries[0].issue, Some("zipFail"));
    let compressed = single(MODERN, &data, false, 1);
    assert_eq!(compressed.status, "pass");
    assert_eq!(compressed.libraries[0].zip_aligned, None);
    let old = single(LEGACY, &fixture(LEGACY), true, 16384);
    assert_eq!(old.libraries[0].issue, Some("elfFail"));
    assert_eq!(single(LEGACY, &fixture(LEGACY), false, 1).status, "fail");
}
#[test]
fn elf_details_and_size() {
    let a = analyze(DEMO).unwrap();
    assert_eq!(a.status, "fail");
    assert_eq!(a.abis["arm64-v8a"].count, 2);
    assert_eq!(a.libraries.len(), 4);
    assert_eq!(a.libraries.iter().filter(|l| l.status == "pass").count(), 1);
    assert!(
        a.libraries
            .iter()
            .any(|l| l.issue == Some("compressedConflict") && l.zip_aligned.is_none())
    );
    for l in &a.libraries {
        let h = l.elf.as_ref().unwrap();
        assert_eq!(h.abi_matches, Some(true));
        assert_eq!(h.loads.len(), 3);
        assert!(h.needed.contains(&"libc.so".to_string()));
        assert!(
            a.entries[l.entry]
                .path
                .ends_with(h.soname.as_deref().unwrap())
        );
        assert_eq!(h.bits, if h.arch == "armeabi-v7a" { 32 } else { 64 });
    }
    assert_eq!(a.payload.packed + a.overhead, DEMO.len() as u64);
    assert_eq!(a.entries.len(), a.payload.count);
    assert_eq!(
        a.categories.values().map(|b| b.expanded).sum::<u64>(),
        a.payload.expanded
    );
    assert!(
        a.duplicates
            .iter()
            .any(|g| g.len() == 2 && g.iter().all(|i| a.entries[*i].path.ends_with(".txt")))
    );
}
#[test]
fn invalid_or_external_is_not_a_pass() {
    let data = fixture(MODERN);
    assert_eq!(
        single("assets/liba.so", &data, true, 16384).status,
        "unknown"
    );
    let wrong = single("lib/x86_64/liba.so", &data, true, 16384);
    assert_eq!(wrong.libraries[0].issue, Some("wrongAbi"));
    for end in [0, 7, 32, 63, 65, 100] {
        assert_eq!(single(MODERN, &data[..end], true, 16384).status, "unknown");
    }
    let mut invalid_version = data.clone();
    invalid_version[6] = 0;
    assert_eq!(single(MODERN, &invalid_version, false, 1).status, "unknown");
    let mut invalid = data.clone();
    invalid[32..40].fill(255);
    assert_eq!(single(MODERN, &invalid, true, 16384).status, "unknown");
    let mut load = data.clone();
    let first = load[64..]
        .chunks(56)
        .position(|p| p.starts_with(&[1, 0, 0, 0]))
        .unwrap()
        * 56
        + 64;
    load[first + 16] ^= 1;
    assert_eq!(single(MODERN, &load, true, 16384).status, "fail");
    assert!(analyze(b"not a zip").is_err());
}
#[test]
fn no_64_bit_library_is_not_a_pass() {
    let name = "lib/armeabi-v7a/libarm.so";
    assert_eq!(single(name, &fixture(name), true, 4).status, "otherAbi");
    assert_eq!(
        analyze(include_bytes!("../testdata/test.apk"))
            .unwrap()
            .status,
        "noLibs"
    );
}
