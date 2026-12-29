//! APK metadata is independent of bytecode availability (e.g. resource splits).
use crate::{MIB, Result, signing};
use apk_info_axml::{ARSC, AXML};
use base64::{Engine, engine::general_purpose::STANDARD};
use serde_json::{Value, json};
use std::{
    collections::BTreeMap,
    io::{Cursor, Read},
};
#[cfg(target_arch = "wasm32")]
use wasm_bindgen::prelude::*;
use zip::ZipArchive;

type Archive<'a> = ZipArchive<Cursor<&'a [u8]>>;
pub(crate) fn entry(zip: &mut Archive, name: &str, max: usize) -> Option<Vec<u8>> {
    let file = zip.by_name(name).ok()?;
    if file.size() > max as u64 {
        return None;
    }
    let mut bytes = Vec::new();
    file.take(max as u64 + 1).read_to_end(&mut bytes).ok()?;
    (bytes.len() <= max).then_some(bytes)
}

pub(crate) fn manifest(zip: &mut Archive, resolve: bool) -> Option<Value> {
    let bytes = entry(zip, "AndroidManifest.xml", 4 * MIB)?;
    let xml = AXML::new(&mut bytes.as_slice(), None).ok()?;
    let res = if resolve {
        entry(zip, "resources.arsc", 32 * MIB).and_then(|b| ARSC::new(&mut b.as_slice()).ok())
    } else {
        None
    };
    let attr = |tag, key| xml.get_attribute_value(tag, key, res.as_ref());
    let app = |key| attr("application", key);
    let permissions: Vec<_> = xml
        .root
        .descendants()
        .filter(|e| e.name().starts_with("uses-permission"))
        .filter_map(|e| e.attr("name"))
        .collect();
    let mut components = BTreeMap::new();
    for tag in [
        "activity",
        "activity-alias",
        "service",
        "receiver",
        "provider",
    ] {
        components.insert(
            tag,
            xml.root.descendants().filter(|e| e.name() == tag).count(),
        );
    }
    Some(json!({
      "package":attr("manifest","package"),"version":attr("manifest","versionName"),
      "versionCode":attr("manifest","versionCode"),"min":attr("uses-sdk","minSdkVersion"),
      "target":attr("uses-sdk","targetSdkVersion"),"compile":attr("manifest","compileSdkVersion"),
      "label":app("label"),"icon":app("icon"),"debuggable":app("debuggable"),
      "allowBackup":app("allowBackup"),"extractNativeLibs":app("extractNativeLibs"),"split":attr("manifest","split"),
      "permissions":permissions,"activities":xml.get_main_activities().collect::<Vec<_>>(),
      "components":components
    }))
}

fn icon(zip: &mut Archive, path: &str) -> Option<String> {
    if !path.starts_with("res/") {
        return None;
    }
    let bytes = entry(zip, path, MIB)?;
    let mime = if bytes.starts_with(b"\x89PNG\r\n\x1a\n") {
        "png"
    } else if bytes.starts_with(b"RIFF") && bytes.get(8..12) == Some(b"WEBP") {
        "webp"
    } else if bytes.starts_with(&[0xff, 0xd8, 0xff]) {
        "jpeg"
    } else {
        return None;
    };
    Some(format!(
        "data:image/{mime};base64,{}",
        STANDARD.encode(bytes)
    ))
}

pub fn inspect(data: &[u8]) -> Result<Value> {
    if data.len() > 512 * MIB {
        return Err("Input size limit exceeded".into());
    }
    let mut zip = ZipArchive::new(Cursor::new(data)).map_err(|_| "Invalid archive")?;
    let mut abis = BTreeMap::new();
    let mut dex = 0;
    let mut embedded = 0;
    for path in zip.file_names() {
        if path.ends_with(".so")
            && let Some((abi, lib)) = path
                .strip_prefix("lib/")
                .and_then(|rest| rest.split_once('/'))
            && !abi.is_empty()
            && !lib.contains('/')
        {
            *abis.entry(abi.to_owned()).or_insert(0usize) += 1;
        }
        if path.ends_with(".dex") {
            if dex_number(path).is_some() {
                dex += 1
            } else {
                embedded += 1
            }
        }
    }
    let manifest = manifest(&mut zip, true);
    let image = manifest
        .as_ref()
        .and_then(|m| m["icon"].as_str())
        .and_then(|path| icon(&mut zip, path));
    let signing = signing::read(data, &mut zip);
    Ok(
        json!({"manifest":manifest,"icon":image,"signing":signing,"abis":abis,"dex":dex,"embedded":embedded,"entries":zip.len()}),
    )
}

pub(crate) fn dex_number(path: &str) -> Option<u32> {
    let n = path.strip_prefix("classes")?.strip_suffix(".dex")?;
    if n.is_empty() {
        return Some(1);
    }
    if n.starts_with('0') || !n.bytes().all(|c| c.is_ascii_digit()) {
        return None;
    }
    n.parse().ok().filter(|k| *k >= 2)
}

// Keep only the selected package in the worker. Construct a call index on demand.
#[cfg(target_arch = "wasm32")]
#[wasm_bindgen]
pub struct Package {
    bytes: Box<[u8]>,
}
#[cfg(target_arch = "wasm32")]
#[wasm_bindgen]
impl Package {
    #[wasm_bindgen(constructor)]
    pub fn new(bytes: Box<[u8]>) -> Self {
        Self { bytes }
    }
    pub fn inspect(&self) -> Result<String> {
        Ok(inspect(&self.bytes)?.to_string())
    }
    pub fn layout(&self) -> Result<String> {
        serde_json::to_string(&crate::layout::analyze(&self.bytes)?).map_err(|e| e.to_string())
    }
    pub fn index(&self, mapping: &str, flags: &str) -> Result<crate::Index> {
        crate::Index::load(&self.bytes, mapping, flags)
    }
}
