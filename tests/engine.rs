use dexfinder_rs::Index;
use std::io::{Cursor, Read, Write};

const APK: &[u8] = include_bytes!("../testdata/test.apk");
fn dex() -> Vec<u8> {
    let mut zip = zip::ZipArchive::new(Cursor::new(APK)).unwrap();
    let mut data = vec![];
    zip.by_name("classes.dex")
        .unwrap()
        .read_to_end(&mut data)
        .unwrap();
    data
}
#[test]
fn manifest_and_totals() {
    let i = Index::load(APK, "", "").unwrap();
    let s = i.stats();
    assert_eq!(s["methods"], 4289);
    assert_eq!(s["fields"], 2344);
    assert_eq!(s["strings"], 1311);
    assert_eq!(s["classes"], 836);
    assert_eq!(s["types"], 1409);
    assert_eq!(s["manifest"]["package"], "com.test.dexfinder");
    assert_eq!(s["manifest"]["target"], "35");
    assert_eq!(
        s["manifest"]["permissions"][0],
        "android.permission.ACCESS_FINE_LOCATION"
    );
}
#[test]
fn exact_trace_and_caller() {
    let i = Index::load(&dex(), "", "").unwrap();
    let q = "Landroid/location/LocationManager;->requestLocationUpdates(Ljava/lang/String;JFLandroid/location/LocationListener;)V";
    let ids = i.query(q, "method").unwrap();
    assert_eq!(ids.len(), 1);
    assert_eq!(i.query("android.location.LocationManager#requestLocationUpdates(java.lang.String,long,float,android.location.LocationListener)","method").unwrap(),ids);
    assert!(
        i.query(&q.replace("LocationManager", "locationmanager"), "method")
            .unwrap()
            .is_empty()
    );
    assert_eq!(
        i.query(
            "android.location.LocationManager#requestLocationUpdates",
            "method"
        )
        .unwrap()
        .len(),
        3
    );
    let r = i.report(&ids, 4);
    let root = &r["results"][0];
    assert_eq!(root["count"], 3);
    assert_eq!(root["callers"].as_array().unwrap().len(), 2);
    assert!(root.to_string().contains("MainActivity#onCreate"));
    assert!(
        i.query("TestEntry#runAllTests", "caller")
            .unwrap()
            .contains(&ids[0])
    );
    assert!(i.query(q, "field").unwrap().is_empty());
    assert!(i.query("", "table").unwrap().len() > i.query("", "string").unwrap().len());
}
#[test]
fn mapping_and_restrictions() {
    let csv = "Landroid/location/LocationManager;->requestLocationUpdates(Ljava/lang/String;JFLandroid/location/LocationListener;)V,blocked\n";
    let i = Index::load(APK, include_str!("../testdata/test_mapping.txt"), csv).unwrap();
    assert_eq!(i.stats()["mapped"], 836);
    assert!(!i.query("StaticCases#<init>", "method").unwrap().is_empty());
    assert_eq!(i.query("", "hidden").unwrap().len(), 1);
    assert_eq!(i.stats()["hidden"], 1);
}
#[test]
fn multiple_dex() {
    let mut z = zip::ZipWriter::new(Cursor::new(Vec::new()));
    let data = dex();
    for name in ["classes2.dex", "classes.dex"] {
        z.start_file(name, zip::write::SimpleFileOptions::default())
            .unwrap();
        z.write_all(&data).unwrap();
    }
    let i = Index::load(&z.finish().unwrap().into_inner(), "", "").unwrap();
    let s = i.stats();
    assert_eq!(s["classes"], 1672);
    assert_eq!(s["fields"], 2344);
    let r = i.report(&i.query("requestLocationUpdates", "method").unwrap(), 1);
    assert_eq!(r["results"][0]["count"], 6);
    assert!(r.to_string().contains("classes2.dex"));
}
#[test]
fn broken_inputs() {
    let mut d = dex();
    for end in [0, 4, 8, 111, 112, d.len() - 1] {
        assert!(Index::load(&d[..end], "", "").is_err())
    }
    for offset in [56, 60, 68, 76, 84, 92, 100] {
        let backup = d[offset..offset + 4].to_vec();
        d[offset..offset + 4].fill(255);
        assert!(Index::load(&d, "", "").is_err());
        d[offset..offset + 4].copy_from_slice(&backup);
    }
    assert!(Index::load(b"PK\x03\x04bad", "", "").is_err());
    assert!(Index::load(APK, "", "broken").is_err());
}
