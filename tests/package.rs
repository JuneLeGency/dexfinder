use dexfinder_rs::{Index, hashes::digest, package::inspect};
use serde_json::json;
const APK: &[u8] = include_bytes!("../testdata/demo-signed.apk");
const A: &str = "a87cde5ad36eb632338e68fc65a5f049fa8b6b2be0403b4273288f22fc4ae706";
#[test]
fn certificate_vs_file() {
    let data = inspect(APK).unwrap();
    let s = &data["signing"];
    assert_eq!(s["unreadable"], json!([]), "{s}");
    assert!(s["verified"].is_null());
    let cert = &s["signers"][0];
    assert_eq!(s["signers"].as_array().unwrap().len(), 1);
    assert_eq!(cert["schemes"], json!(["v1", "v2", "v3"]));
    let fp = &cert["fingerprints"];
    assert_eq!(fp["sha256"], A);
    assert_eq!(fp["sha1"], "93ddabdba530cba2a2daa150965b240c8b76a3fd");
    assert_eq!(fp["md5"], "873ca2adbaed161008d121607d35447d");
    assert_ne!(fp["sha256"], digest(APK).sha256);
    assert!(
        cert["subject"]
            .as_str()
            .unwrap()
            .contains("DexFinder Demo A")
    );
    assert_eq!(data["manifest"]["label"], "DexFinderTest");
    assert_eq!(data["manifest"]["versionCode"], "1", "{data}");
    assert_eq!(data["dex"], 1);
}
#[test]
fn independent_schemes_without_dex() {
    for (data, scheme) in [
        (include_bytes!("../testdata/v1-only.apk").as_slice(), "v1"),
        (include_bytes!("../testdata/v2-only.apk").as_slice(), "v2"),
    ] {
        let v = inspect(data).unwrap();
        assert_eq!(v["dex"], 0);
        assert_eq!(
            v["signing"]["signers"][0]["schemes"],
            json!([scheme]),
            "{v}"
        );
        assert_eq!(v["signing"]["signers"][0]["fingerprints"]["sha256"], A);
    }
}
#[test]
fn multi_signer() {
    let v = inspect(include_bytes!("../testdata/multi-signer.apk")).unwrap();
    let mut signers: Vec<_> = v["signing"]["signers"]
        .as_array()
        .unwrap()
        .iter()
        .map(|s| s["fingerprints"]["sha256"].as_str().unwrap())
        .collect();
    signers.sort_unstable();
    assert_eq!(
        signers,
        [
            A,
            "d71987e892809a6a924eb4f108bbb318fa6cdb84609ea3d5d6de5051b3dcac0d"
        ]
    );
}
#[test]
fn unsigned_and_malformed_are_distinct() {
    let v = inspect(include_bytes!("../testdata/test.apk")).unwrap();
    assert_eq!(v["signing"]["signers"], json!([]));
    assert_eq!(v["signing"]["unreadable"], json!([]));
    let mut damaged = APK.to_vec();
    let start = damaged
        .windows(16)
        .rposition(|s| s == b"APK Sig Block 42")
        .unwrap();
    damaged[start - 8..start].fill(255);
    let meta = inspect(&damaged).unwrap();
    assert_eq!(meta["signing"]["unreadable"], json!(["APK"]));
    assert_eq!(meta["signing"]["signers"][0]["schemes"], json!(["v1"]));
    assert!(inspect(b"bad").is_err());
}
#[test]
fn count_semantics() {
    let index = Index::load(APK, "", "").unwrap();
    let stats = index.stats();
    let f = &stats["files"][0];
    assert_eq!(f["method_ids"], 6449);
    assert_eq!(f["defined_methods"], 4155);
    assert_eq!(f["methods_with_code"], 3951);
    assert_eq!(f["invoke_sites"], 18580);
    assert_eq!(stats["methods"], 4289);
    assert!(index.breakdown()["classes"].as_array().unwrap().len() > 1);
}

#[test]
fn root_dex_sorted_and_embedded_separate() {
    use std::io::{Cursor, Read, Write};
    let mut src = zip::ZipArchive::new(Cursor::new(APK)).unwrap();
    let mut bytes = Vec::new();
    src.by_name("classes.dex")
        .unwrap()
        .read_to_end(&mut bytes)
        .unwrap();
    let mut z = zip::ZipWriter::new(Cursor::new(Vec::new()));
    for name in [
        "classes10.dex",
        "assets/classes.dex",
        "classes.dex",
        "classes2.dex",
    ] {
        z.start_file(
            name,
            zip::write::SimpleFileOptions::default()
                .compression_method(zip::CompressionMethod::Stored),
        )
        .unwrap();
        z.write_all(&bytes).unwrap();
    }
    for name in ["lib/arm64-v8a/a.so", "lib/arm64-v8a/b.so", "lib/x86/c.so"] {
        z.start_file(name, zip::write::SimpleFileOptions::default())
            .unwrap();
    }
    let apk = z.finish().unwrap().into_inner();
    let p = inspect(&apk).unwrap();
    assert_eq!(p["abis"], json!({"arm64-v8a":2,"x86":1}));
    assert_eq!(p["dex"], 3);
    assert_eq!(p["embedded"], 1);
    let i = Index::load(&apk, "", "").unwrap();
    let s = i.stats();
    assert_eq!(s["files"][1]["name"], "classes2.dex");
    assert_eq!(s["files"][2]["name"], "classes10.dex");
    assert_eq!(s["files"][3]["embedded"], true);
    assert_eq!(s["methods"], 4289);
    let simple = Index::load(APK, "", "").unwrap();
    assert_eq!(
        i.breakdown()["classes"][0][1].as_u64().unwrap(),
        3 * simple.breakdown()["classes"][0][1].as_u64().unwrap()
    );
}
