//! File checksums and X.509 fingerprints share the same byte-level implementation.
//! MD5 and SHA-1 are provided for interoperability with legacy tools.
use md5::Md5;
use serde::Serialize;
use sha1::Sha1;
use sha2::{Digest, Sha256};
#[cfg(target_arch = "wasm32")]
use wasm_bindgen::prelude::*;

#[derive(Debug, Serialize, PartialEq)]
pub struct Digests {
    pub sha256: String,
    pub sha1: String,
    pub md5: String,
}

pub(crate) fn hex(bytes: &[u8]) -> String {
    use std::fmt::Write;
    let mut s = String::with_capacity(bytes.len() * 2);
    for b in bytes {
        write!(s, "{b:02x}").unwrap();
    }
    s
}

#[derive(Default)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen)]
pub struct FileHasher {
    sha256: Sha256,
    sha1: Sha1,
    md5: Md5,
}

#[cfg_attr(target_arch = "wasm32", wasm_bindgen)]
impl FileHasher {
    #[cfg_attr(target_arch = "wasm32", wasm_bindgen(constructor))]
    pub fn new() -> Self {
        Self::default()
    }
    pub fn update(&mut self, chunk: &[u8]) {
        self.sha256.update(chunk);
        self.sha1.update(chunk);
        self.md5.update(chunk);
    }
    pub fn finish(self) -> String {
        serde_json::to_string(&self.digests()).unwrap()
    }
}
impl FileHasher {
    fn digests(self) -> Digests {
        Digests {
            sha256: hex(&self.sha256.finalize()),
            sha1: hex(&self.sha1.finalize()),
            md5: hex(&self.md5.finalize()),
        }
    }
}
pub fn digest(bytes: &[u8]) -> Digests {
    let mut h = FileHasher::new();
    h.update(bytes);
    h.digests()
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn stream_and_vectors() {
        let mut h = FileHasher::new();
        for chunk in [b"a".as_slice(), b"", b"bc"] {
            h.update(chunk)
        }
        let d = h.digests();
        assert_eq!(d, digest(b"abc"));
        assert_eq!(d.md5, "900150983cd24fb0d6963f7d28e17f72");
        assert_eq!(d.sha1, "a9993e364706816aba3e25717850c26c9cd0d89d");
        assert_eq!(
            d.sha256,
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
        assert_eq!(digest(b"").md5, "d41d8cd98f00b204e9800998ecf8427e");
    }
}
