mod dex;
mod elf;
pub mod hashes;
pub mod layout;
mod mapping;
pub mod package;
mod signing;

use mapping::Mapping;
use serde::Serialize;
use serde_json::{Value, json};
use std::{
    cell::OnceCell,
    collections::{HashMap, HashSet},
    io::{Cursor, Read},
    rc::Rc,
};
#[cfg(target_arch = "wasm32")]
use wasm_bindgen::prelude::*;

type Result<T> = std::result::Result<T, String>;
const MIB: usize = 1 << 20;
#[derive(Debug, Hash, Eq, PartialEq, Clone, Copy, Serialize)]
#[serde(rename_all = "lowercase")]
enum Kind {
    Method,
    Field,
    String,
}

#[derive(Default, Serialize)]
struct DexFile {
    name: String,
    classes: usize,
    bytes: usize,
    methods: usize, // Legacy name for the method_ids table length.
    method_ids: usize,
    field_ids: usize,
    defined_methods: usize,
    methods_with_code: usize,
    invoke_sites: usize,
    embedded: bool,
    version: String,
    #[serde(skip)]
    by_class: Vec<(Rc<str>, usize)>,
}
struct Site {
    caller: u32,
    dex: u32,
    pc: u32,
}
struct Symbol {
    kind: Kind,
    raw: Rc<str>,
    java: OnceCell<String>,
    sites: Vec<Site>,
    flag: Option<String>,
}

#[derive(Default)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen)]
pub struct Index {
    files: Vec<DexFile>,
    types: HashSet<Rc<str>>,
    ids: [HashMap<Rc<str>, u32>; 3],
    symbols: Vec<Symbol>,
    mapping: Mapping,
    manifest: Value,
    counts: [usize; 3],
    order: Vec<u32>,
    mapped: usize,
    restricted: usize,
}

impl Index {
    fn intern(&mut self, kind: Kind, raw: &str) -> u32 {
        let ids = &mut self.ids[kind as usize];
        if let Some(&id) = ids.get(raw) {
            return id;
        }
        let id = self.symbols.len() as u32;
        let raw: Rc<str> = raw.into();
        ids.insert(raw.clone(), id);
        self.symbols.push(Symbol {
            kind,
            raw,
            sites: vec![],
            java: OnceCell::new(),
            flag: None,
        });
        id
    }
    fn archive(&mut self, data: &[u8]) -> Result<()> {
        let mut zip = zip::ZipArchive::new(Cursor::new(data))
            .map_err(|_| "Expected APK, DEX or ZIP with classes*.dex")?;
        let mut entries: Vec<_> = zip
            .file_names()
            .filter(|path| {
                let name = path.rsplit('/').next().unwrap();
                name.starts_with("classes") && name.ends_with(".dex")
            })
            .map(str::to_string)
            .collect();
        if entries.is_empty() {
            return Err("No classes*.dex found".into());
        }
        if entries.len() > 128 {
            return Err("Too many DEX files (max 128)".into());
        }
        entries.sort_by_key(|path| package::dex_number(path).unwrap_or(u32::MAX));
        let mut remaining = 256 * MIB;
        let mut buffer = vec![];
        for entry in entries {
            let file = zip.by_name(&entry).map_err(|e| e.to_string())?;
            if file.size() > remaining as u64 {
                return Err("DEX data exceeds 256 MiB".into());
            }
            buffer.clear();
            file.take(remaining as u64 + 1)
                .read_to_end(&mut buffer)
                .map_err(|e| e.to_string())?;
            remaining = remaining
                .checked_sub(buffer.len())
                .ok_or("DEX data exceeds 256 MiB")?;
            dex::scan(&buffer, &entry, self).map_err(|e| format!("{entry}: {e}"))?;
        }
        self.manifest = package::manifest(&mut zip, false).unwrap_or(Value::Null);
        Ok(())
    }
    fn flags(&mut self, csv: &str) -> Result<()> {
        let mut valid = false;
        for line in csv.lines() {
            let Some((api, flags)) = line.split_once(',') else {
                continue;
            };
            if !api.contains("->") {
                continue;
            }
            valid = true;
            if let Some(flag) = flags.split(',').find(|f| {
                matches!(*f, "blocked" | "unsupported" | "blacklist" | "greylist")
                    || f.starts_with("max-target-")
                    || f.starts_with("greylist-max-")
            }) {
                let kind = if api.contains('(') {
                    Kind::Method
                } else {
                    Kind::Field
                };
                if let Some(&id) = self.ids[kind as usize].get(api) {
                    self.symbols[id as usize].flag = Some(flag.into());
                }
            }
        }
        if !csv.is_empty() && !valid {
            return Err("Invalid hiddenapi-flags.csv".into());
        }
        Ok(())
    }
    pub fn load(data: &[u8], mapping: &str, flags: &str) -> Result<Self> {
        let mut index = Self::default();
        if data.len() > 512 * MIB || mapping.len() > 128 * MIB || flags.len() > 128 * MIB {
            return Err("Input size limit exceeded".into());
        }
        if data.starts_with(b"dex\n") {
            if data.len() > 256 * MIB {
                return Err("DEX data exceeds 256 MiB".into());
            }
            dex::scan(data, "classes.dex", &mut index)?;
        } else {
            index.archive(data)?
        }
        index.mapping = Mapping::parse(mapping)?;
        index.mapped = index
            .mapping
            .classes
            .keys()
            .filter(|c| {
                index
                    .types
                    .contains(format!("L{};", c.replace('.', "/")).as_str())
            })
            .count();
        index.flags(flags)?;
        index.ids = Default::default();
        for (id, s) in index.symbols.iter().enumerate() {
            if !s.sites.is_empty() {
                index.counts[s.kind as usize] += 1;
                index.restricted += usize::from(s.flag.is_some());
                index.order.push(id as u32);
            }
        }
        Ok(index)
    }
    fn label<'a>(&self, s: &'a Symbol) -> &'a str {
        s.java.get_or_init(|| {
            self.mapping
                .java(&s.raw)
                .unwrap_or_else(|| s.raw.to_string())
        })
    }
    fn row(&self, id: u32) -> Value {
        let s = &self.symbols[id as usize];
        let label = if s.kind == Kind::String {
            &*s.raw
        } else {
            self.label(s)
        };
        json!({"id":id,"kind":s.kind,"api":&*s.raw,"label":label,"count":s.sites.len(),"flag":s.flag})
    }
    pub fn query(&self, query: &str, scope: &str) -> Result<Vec<u32>> {
        let q = query.to_lowercase();
        let exact = query.starts_with('L')
            && query.contains(";->")
            && (query.contains(':')
                || query
                    .split_once(')')
                    .is_some_and(|(_, ret)| !ret.is_empty()));
        // Unmapped identifiers are already present verbatim in the DEX descriptor.
        // Avoid materializing Java labels for every symbol on a plain keyword query.
        let plain = self.mapping.classes.is_empty()
            && q.bytes()
                .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'_' | b'$'))
            && ![
                "void", "byte", "char", "boolean", "short", "int", "long", "float", "double",
            ]
            .iter()
            .any(|primitive| primitive.contains(&q));
        let java_query = if q.contains('#') && q.contains('(') {
            q.split(',').map(str::trim).collect::<Vec<_>>().join(", ")
        } else {
            q.clone()
        };
        let matches = |s: &Symbol| {
            if exact && s.kind != Kind::String {
                return s.raw.as_ref() == query;
            }
            q.is_empty()
                || s.raw.to_lowercase().contains(&q)
                || (!plain
                    && s.kind != Kind::String
                    && self.label(s).to_lowercase().contains(&java_query))
        };
        let caller = if scope == "caller" {
            Some(
                self.symbols
                    .iter()
                    .map(|s| s.kind == Kind::Method && matches(s))
                    .collect::<Vec<_>>(),
            )
        } else {
            None
        };
        let mut hits = vec![];
        if scope == "table" {
            for (i, s) in self.symbols.iter().enumerate() {
                if s.kind == Kind::String && matches(s) {
                    hits.push(i as u32)
                }
            }
        } else {
            if !matches!(
                scope,
                "all" | "method" | "field" | "string" | "caller" | "callee" | "hidden"
            ) {
                return Err("Unknown scope".into());
            }
            for &id in &self.order {
                let s = &self.symbols[id as usize];
                let include = match scope {
                    "method" => s.kind == Kind::Method,
                    "field" => s.kind == Kind::Field,
                    "string" => s.kind == Kind::String,
                    "callee" => s.kind != Kind::String,
                    "hidden" => s.flag.is_some(),
                    _ => true,
                };
                if include
                    && if let Some(c) = &caller {
                        s.sites.iter().any(|site| c[site.caller as usize])
                    } else {
                        matches(s)
                    }
                {
                    hits.push(id)
                }
            }
        }
        hits.sort_by_key(|&id| std::cmp::Reverse(self.symbols[id as usize].sites.len()));
        Ok(hits)
    }
    fn walk(&self, id: u32, depth: usize, path: &mut Vec<u32>, remaining: &mut usize) -> Value {
        let mut row = self.row(id);
        if path.contains(&id) {
            row["cycle"] = true.into();
            return row;
        }
        if depth == 0 {
            return row;
        }
        path.push(id);
        // Reserve space for the immediate callers before expanding any one branch.
        let mut positions = HashMap::new();
        let mut edges: Vec<(&Site, usize)> = Vec::new();
        for site in &self.symbols[id as usize].sites {
            let key = (site.caller, site.dex);
            if let Some(&pos) = positions.get(&key) {
                let edge: &mut (&Site, usize) = &mut edges[pos];
                edge.1 += 1;
            } else if *remaining > 0 {
                *remaining -= 1;
                positions.insert(key, edges.len());
                edges.push((site, 1));
            } else {
                row["truncated"] = true.into();
            }
        }
        let mut callers = Vec::with_capacity(edges.len());
        for (site, n) in edges {
            let mut next = self.walk(site.caller, depth - 1, path, remaining);
            next["dex"] = json!(self.files[site.dex as usize].name);
            next["pc"] = json!(site.pc);
            next["occurrences"] = json!(n);
            callers.push(next);
        }
        path.pop();
        row["callers"] = Value::Array(callers);
        row
    }
    pub fn report(&self, ids: &[u32], depth: usize) -> Value {
        let mut budget = 10000;
        let rows: Vec<_> = ids
            .iter()
            .map(|&id| {
                if depth > 0 {
                    return self.walk(id, depth.min(12), &mut vec![], &mut budget);
                }
                let mut row = self.row(id);
                let mut grouped = std::collections::BTreeMap::new();
                for site in &self.symbols[id as usize].sites {
                    *grouped.entry(site.caller).or_insert(0usize) += 1;
                }
                row["callers"] = Value::Array(
                    grouped
                        .into_iter()
                        .map(|(caller, n)| {
                            let s = &self.symbols[caller as usize];
                            json!({"method":&*s.raw,"label":self.label(s),"occurrences":n})
                        })
                        .collect(),
                );
                row
            })
            .collect();
        json!({"summary":self.stats(),"results":rows})
    }
    pub fn breakdown(&self) -> Value {
        let mut packages: HashMap<String, usize> = HashMap::new();
        let mut classes: HashMap<String, usize> = HashMap::new();
        for file in self.files.iter().filter(|f| !f.embedded) {
            for (descriptor, n) in &file.by_class {
                let raw = descriptor
                    .strip_prefix('L')
                    .unwrap_or(descriptor)
                    .trim_end_matches(';')
                    .replace('/', ".");
                let name = self.mapping.classes.get(&raw).unwrap_or(&raw);
                let package = name.rsplit_once('.').map_or("", |(p, _)| p);
                *packages.entry(package.to_owned()).or_default() += n;
                *classes.entry(name.clone()).or_default() += n;
            }
        }
        fn largest(mut items: Vec<(String, usize)>) -> Vec<(String, usize)> {
            items.sort_unstable_by(|a, b| b.1.cmp(&a.1).then_with(|| a.0.cmp(&b.0)));
            items.truncate(30);
            items
        }
        json!({"packages":largest(packages.into_iter().collect()),"classes":largest(classes.into_iter().collect())})
    }
    pub fn stats(&self) -> Value {
        json!({"files":self.files,"manifest":self.manifest,"classes":self.files.iter().map(|f|f.classes).sum::<usize>(),
        "types":self.types.len(),"methods":self.counts[0],"fields":self.counts[1],"strings":self.counts[2],
        "mapped":self.mapped,"mapping":self.mapping.classes.len(),"hidden":self.restricted})
    }
}

#[cfg(target_arch = "wasm32")]
#[wasm_bindgen]
impl Index {
    #[wasm_bindgen(constructor)]
    pub fn new(bytes: &[u8], mapping: &str, flags: &str) -> Result<Index> {
        Self::load(bytes, mapping, flags)
    }
    pub fn summary(&self) -> String {
        self.stats().to_string()
    }
    pub fn distribution(&self) -> String {
        self.breakdown().to_string()
    }
    pub fn search(&self, q: &str, scope: &str, offset: usize) -> Result<String> {
        let ids = self.query(q, scope)?;
        let rows: Vec<_> = ids
            .iter()
            .skip(offset)
            .take(60)
            .map(|&id| self.row(id))
            .collect();
        Ok(json!({"total":ids.len(),"rows":rows}).to_string())
    }
    pub fn trace(&self, id: u32, depth: usize) -> Result<String> {
        if id as usize >= self.symbols.len() {
            return Err("Unknown reference".into());
        }
        Ok(self
            .walk(id, depth.min(12), &mut vec![], &mut 500)
            .to_string())
    }
    pub fn export(&self, q: &str, scope: &str) -> Result<String> {
        let ids = self.query(q, scope)?;
        if ids.len() > 25000 {
            return Err("请将导出范围缩小到 25,000 条以内".into());
        }
        Ok(self.report(&ids, 0).to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn cycle_and_bounded_tree() {
        let mut index = Index::default();
        index.files.push(DexFile {
            name: "classes.dex".into(),
            bytes: 0,
            methods: 3,
            classes: 1,
            ..Default::default()
        });
        let a = index.intern(Kind::Method, "LA;->a()V");
        let b = index.intern(Kind::Method, "LA;->b()V");
        let c = index.intern(Kind::Method, "LA;->c()V");
        for (target, caller, pc) in [(a, b, 5), (a, b, 9), (a, c, 8), (b, a, 1)] {
            index.symbols[target as usize]
                .sites
                .push(Site { caller, pc, dex: 0 });
        }
        let root = index.walk(a, 12, &mut vec![], &mut 5);
        assert_eq!(root["callers"][0]["occurrences"], 2);
        assert_eq!(root["callers"][0]["pc"], 5);
        assert_eq!(root["callers"][0]["callers"][0]["cycle"], true);
        let bounded = index.walk(a, 12, &mut vec![], &mut 2);
        assert_eq!(bounded["callers"][0]["truncated"], true);
        assert_eq!(bounded["callers"][1]["id"], c);
    }
}
