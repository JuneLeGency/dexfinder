//! Read signer certificates, not a cryptographic verdict on the archive.
//! v1 CMS identifies signing leaves by SignerInfo, never by certificate order.
//! For v2/v3, only the first cert in each signer's chain identifies the signer.
use crate::{
    MIB,
    hashes::{self, Digests},
};
use cms::{
    cert::CertificateChoices,
    content_info::ContentInfo,
    signed_data::{SignedData, SignerIdentifier},
};
use serde::Serialize;
use std::io::Cursor;
use x509_cert::{
    Certificate,
    der::{Decode, Encode},
    ext::pkix::SubjectKeyIdentifier,
};

#[derive(Serialize)]
struct Signer {
    schemes: Vec<&'static str>,
    subject: String,
    issuer: String,
    serial: String,
    from: String,
    until: String,
    fingerprints: Digests,
}
#[derive(Default, Serialize)]
pub struct Signing {
    signers: Vec<Signer>,
    unreadable: Vec<&'static str>,
    inspected: bool,
    verified: Option<bool>,
}

type Parsed<T> = std::result::Result<T, ()>;
impl Signing {
    fn issue(&mut self, scheme: &'static str) {
        if !self.unreadable.contains(&scheme) {
            self.unreadable.push(scheme)
        }
    }
    fn add(&mut self, scheme: &'static str, cert: &Certificate, der: &[u8]) -> Parsed<()> {
        if der.len() > 256 * 1024 {
            return Err(());
        }
        let fingerprints = hashes::digest(der);
        if let Some(s) = self
            .signers
            .iter_mut()
            .find(|s| s.fingerprints.sha256 == fingerprints.sha256)
        {
            if !s.schemes.contains(&scheme) {
                s.schemes.push(scheme)
            }
            return Ok(());
        }
        if self.signers.len() >= 32 {
            return Err(());
        }
        let t = cert.tbs_certificate();
        self.signers.push(Signer {
            schemes: vec![scheme],
            subject: t.subject().to_string(),
            issuer: t.issuer().to_string(),
            serial: hashes::hex(t.serial_number().as_bytes()),
            from: t.validity().not_before.to_string(),
            until: t.validity().not_after.to_string(),
            fingerprints,
        });
        Ok(())
    }
    fn v1(&mut self, blob: &[u8]) -> Parsed<()> {
        let info = ContentInfo::from_der(blob).map_err(|_| ())?;
        if info.content_type.to_string() != "1.2.840.113549.1.7.2" {
            return Err(());
        }
        let data = SignedData::from_der(&info.content.to_der().map_err(|_| ())?).map_err(|_| ())?;
        let certs = data.certificates.ok_or(())?.0;
        if certs.len() > 128 || data.signer_infos.0.is_empty() || data.signer_infos.0.len() > 32 {
            return Err(());
        }
        for s in data.signer_infos.0.iter() {
            let cert = certs
                .iter()
                .find_map(|c| {
                    let CertificateChoices::Certificate(c) = c else {
                        return None;
                    };
                    let t = c.tbs_certificate();
                    let matches = match &s.sid {
                        SignerIdentifier::IssuerAndSerialNumber(id) => {
                            t.issuer() == &id.issuer && t.serial_number() == &id.serial_number
                        }
                        SignerIdentifier::SubjectKeyIdentifier(id) => t
                            .get_extension::<SubjectKeyIdentifier>()
                            .ok()
                            .flatten()
                            .is_some_and(|(_, v)| &v == id),
                    };
                    matches.then_some(c)
                })
                .ok_or(())?;
            self.add("v1", cert, &cert.to_der().map_err(|_| ())?)?;
        }
        Ok(())
    }
    fn scheme(&mut self, name: &'static str, mut bytes: &[u8]) -> Parsed<()> {
        let mut signers = field(&mut bytes)?;
        if signers.is_empty() || !bytes.is_empty() {
            return Err(());
        }
        let mut count = 0;
        while !signers.is_empty() {
            count += 1;
            if count > 32 {
                return Err(());
            }
            let mut signer = field(&mut signers)?;
            let mut signed = field(&mut signer)?;
            if name != "v2" {
                take(&mut signer, 8)?;
            }
            if field(&mut signer)?.is_empty()
                || field(&mut signer)?.is_empty()
                || !signer.is_empty()
            {
                return Err(());
            }
            if field(&mut signed)?.is_empty() {
                return Err(());
            }
            let mut chain = field(&mut signed)?;
            if name != "v2" {
                take(&mut signed, 8)?;
            }
            field(&mut signed)?;
            let leaf = field(&mut chain)?;
            if leaf.len() > 256 * 1024 {
                return Err(());
            }
            let cert = Certificate::from_der(leaf).map_err(|_| ())?;
            self.add(name, &cert, leaf)?;
        }
        Ok(())
    }
    fn block(&mut self, before_directory: &[u8]) -> Parsed<()> {
        let Some(prefix) = before_directory.strip_suffix(b"APK Sig Block 42") else {
            return Ok(());
        };
        let (start, footer) = prefix
            .split_at_checked(prefix.len().checked_sub(8).ok_or(())?)
            .ok_or(())?;
        let size = usize::try_from(u64::from_le_bytes(footer.try_into().map_err(|_| ())?))
            .map_err(|_| ())?;
        // size excludes the leading size field, includes both footer fields.
        if !(24..=32 * MIB).contains(&size) {
            return Err(());
        }
        let mut pairs = start
            .get(start.len().checked_sub(size - 16).ok_or(())?..)
            .ok_or(())?;
        if take(&mut pairs, 8)? != footer {
            return Err(());
        }
        let mut count = 0;
        while !pairs.is_empty() {
            count += 1;
            if count > 1024 {
                return Err(());
            }
            let n = usize::try_from(u64::from_le_bytes(take(&mut pairs, 8)?.try_into().unwrap()))
                .map_err(|_| ())?;
            let mut pair = take(&mut pairs, n)?;
            let name = match u32le(&mut pair)? {
                0x7109871a => "v2",
                0xf05368c0 => "v3",
                0x1b93ad61 => "v3.1",
                _ => continue,
            };
            if self.scheme(name, pair).is_err() {
                self.issue(name)
            }
        }
        Ok(())
    }
}

fn take<'a>(data: &mut &'a [u8], size: usize) -> Parsed<&'a [u8]> {
    let (head, tail) = data.split_at_checked(size).ok_or(())?;
    *data = tail;
    Ok(head)
}
fn u32le(data: &mut &[u8]) -> Parsed<u32> {
    Ok(u32::from_le_bytes(take(data, 4)?.try_into().unwrap()))
}
fn field<'a>(data: &mut &'a [u8]) -> Parsed<&'a [u8]> {
    let len = u32le(data)? as usize;
    take(data, len)
}
pub fn read(data: &[u8], zip: &mut zip::ZipArchive<Cursor<&[u8]>>) -> Signing {
    let mut out = Signing {
        inspected: true,
        ..Signing::default()
    };
    let names: Vec<_> = zip
        .file_names()
        .filter(|path| {
            let name = path.to_ascii_uppercase();
            name.strip_prefix("META-INF/").is_some_and(|item| {
                !item.contains('/')
                    && [".RSA", ".DSA", ".EC"]
                        .iter()
                        .any(|end| item.ends_with(end))
            })
        })
        .take(33)
        .map(str::to_string)
        .collect();
    if names.len() > 32 {
        out.issue("v1")
    }
    for name in names.iter().take(32) {
        if crate::package::entry(zip, name, MIB).is_none_or(|bytes| out.v1(&bytes).is_err()) {
            out.issue("v1")
        }
    }
    if data
        .get(..zip.central_directory_start() as usize)
        .is_none_or(|b| out.block(b).is_err())
    {
        out.issue("APK")
    }
    out
}
