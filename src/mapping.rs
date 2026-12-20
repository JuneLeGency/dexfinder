use crate::Result;
use std::collections::HashMap;

#[derive(Default)]
pub struct Mapping {
    pub classes: HashMap<String, String>,
    members: HashMap<String, String>,
}

fn descriptor(ty: &str, classes: &HashMap<&str, &str>) -> String {
    let base = ty.trim_end_matches("[]");
    let mut out = "[".repeat((ty.len() - base.len()) / 2);
    match base {
        "void" => out.push('V'),
        "byte" => out.push('B'),
        "short" => out.push('S'),
        "int" => out.push('I'),
        "long" => out.push('J'),
        "char" => out.push('C'),
        "double" => out.push('D'),
        "float" => out.push('F'),
        "boolean" => out.push('Z'),
        _ => {
            out.push('L');
            out.push_str(&classes.get(base).unwrap_or(&base).replace('.', "/"));
            out.push(';')
        }
    }
    out
}

impl Mapping {
    pub fn parse(text: &str) -> Result<Self> {
        let mut map = Self::default();
        if text.is_empty() {
            return Ok(map);
        }
        let entries = || {
            text.lines()
                .map(str::trim)
                .filter(|s| !s.starts_with('#'))
                .filter_map(|line| line.split_once(" -> "))
        };
        let forward: HashMap<_, _> = text
            .lines()
            .filter_map(|line| line.trim_end().strip_suffix(':')?.trim().split_once(" -> "))
            .collect();
        if forward.is_empty() {
            return Err("Invalid ProGuard/R8 mapping.txt".into());
        }
        for (&orig, &ob) in &forward {
            map.classes.insert(ob.to_string(), orig.to_string());
        }
        // Index full residual signatures. A short name alone confuses overloaded methods.
        let mut owner = String::new();
        let mut last = None;
        for (left, right) in entries() {
            if let Some(ob) = right.strip_suffix(':') {
                last = None;
                owner = format!("L{};->", ob.replace('.', "/"));
                continue;
            }
            let Some((ty, member)) = left.split_once(' ') else {
                continue;
            };
            let ty = ty.rsplit(':').next().unwrap();
            let name = member.split_once('(').map_or(member, |(n, _)| n);
            if name.contains('.') || name == right {
                continue;
            }
            let key = (
                ty,
                member.split_once(')').map_or(member, |(args, _)| args),
                right,
            );
            if last == Some(key) {
                continue;
            }
            last = Some(key);
            let ret = descriptor(ty, &forward);
            let suffix = if let Some((_, rest)) = member.split_once('(') {
                let Some((args, _)) = rest.split_once(')') else {
                    continue;
                };
                let mut sig = "(".to_owned();
                for arg in args.split(',').filter(|x| !x.is_empty()) {
                    sig.push_str(&descriptor(arg.trim(), &forward));
                }
                sig.push(')');
                sig.push_str(&ret);
                sig
            } else {
                format!(":{ret}")
            };
            // Qualified R8 inline frames do not rename the containing method.

            map.members
                .insert(format!("{owner}{right}{suffix}"), name.into());
        }
        Ok(map)
    }
    fn ty(&self, s: &mut &str) -> Option<String> {
        let base = s.trim_start_matches('[');
        let dims = (s.len() - base.len()).min(255);
        *s = base.get(1..)?;
        let mut name = match base.as_bytes()[0] {
            b'L' => {
                let (cls, rest) = s.split_once(';')?;
                *s = rest;
                let java = cls.replace('/', ".");
                self.classes.get(&java).cloned().unwrap_or(java)
            }
            c => match c {
                b'V' => "void",
                b'B' => "byte",
                b'S' => "short",
                b'I' => "int",
                b'J' => "long",
                b'C' => "char",
                b'D' => "double",
                b'F' => "float",
                b'Z' => "boolean",
                _ => return None,
            }
            .to_owned(),
        };
        name.push_str(&"[]".repeat(dims));
        Some(name)
    }
    pub fn java(&self, raw: &str) -> Option<String> {
        let mut s = raw;
        let class = self.ty(&mut s)?;
        let member = s.strip_prefix("->")?;
        let split = member.find(['(', ':'])?;
        let name = self
            .members
            .get(raw)
            .map_or(&member[..split], String::as_str);
        let mut args = &member[split + 1..];
        let mut out = format!("{class}#{name}");
        if member.as_bytes()[split] == b'(' {
            out.push('(');
            while !args.starts_with(')') {
                if !out.ends_with('(') {
                    out.push_str(", ")
                }
                out.push_str(&self.ty(&mut args)?);
            }
            out.push(')');
            args = &args[1..];
        }
        out.push_str(": ");
        out.push_str(&self.ty(&mut args)?);
        Some(out)
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn overloads_and_fields() {
        let m=Mapping::parse("pkg.Foo -> a:\n    1:2:void save(pkg.Bar[],int):3:4 -> b\n    int read() -> b\n    pkg.Bar ref -> b\npkg.Bar -> z:").unwrap();
        assert_eq!(
            m.java("La;->b([Lz;I)V").unwrap(),
            "pkg.Foo#save(pkg.Bar[], int): void"
        );
        assert_eq!(m.java("La;->b()I").unwrap(), "pkg.Foo#read(): int");
        assert_eq!(m.java("La;->b:Lz;").unwrap(), "pkg.Foo#ref: pkg.Bar");
        assert!(Mapping::parse("404: Not Found").is_err());
    }
}
