use dexfinder_rs::Index;
use std::{env, fs, process::ExitCode};

fn run() -> Result<(), Box<dyn std::error::Error>> {
    let mut args = env::args().skip(1);
    let (mut path, mut query, mut mapping, mut flags) =
        (String::new(), String::new(), String::new(), String::new());
    let (mut scope, mut format) = ("all".to_string(), "text".to_string());
    let (mut trace, mut stats, mut depth) = (false, false, 4usize);
    while let Some(arg) = args.next() {
        let mut value = || args.next().ok_or("Missing option value");
        match arg.as_str() {
            "--dex-file" => path = value()?,
            "--mapping" => mapping = fs::read_to_string(value()?)?,
            "--api-flags" => flags = fs::read_to_string(value()?)?,
            "--query" => query = value()?,
            "--scope" => scope = value()?,
            "--format" => format = value()?,
            "--depth" => depth = value()?.parse()?,
            "--trace" => trace = true,
            "--stats" => stats = true,
            "--version" | "-V" => {
                println!("dexfinder-rs v{}", env!("CARGO_PKG_VERSION"));
                return Ok(());
            }
            "--help" | "-h" => {
                println!(
                    "dexfinder-rs --version\ndexfinder-rs --dex-file FILE [--stats] [--mapping FILE] [--api-flags CSV]\n  [--query TEXT] [--scope all|method|field|callee|caller|string|table|hidden]\n  [--trace --depth 1..12] [--format text|json]"
                );
                return Ok(());
            }
            _ => return Err(format!("Unknown argument {arg}").into()),
        }
    }
    if path.is_empty() || !matches!(format.as_str(), "text" | "json") || !(1..=12).contains(&depth)
    {
        return Err("Invalid arguments, see --help".into());
    }
    let index = Index::load(&fs::read(path)?, &mapping, &flags)?;
    if stats {
        let s = index.stats();
        if format == "json" {
            println!("{s}")
        } else {
            println!(
                "Method references: {}\nField references:  {}\nString constants:  {}\nReferenced types:  {}",
                s["methods"], s["fields"], s["strings"], s["types"]
            );
        }
        return Ok(());
    }
    let ids = index.query(&query, &scope)?;
    let report = index.report(&ids, if trace { depth } else { 0 });
    if format == "json" {
        println!("{report}")
    } else {
        for row in report["results"].as_array().unwrap() {
            show(row, 0)
        }
    }
    Ok(())
}
fn show(row: &serde_json::Value, level: usize) {
    let count = row.get("occurrences").unwrap_or(&row["count"]);
    println!(
        "{}{}  ×{}{}{}",
        "  ".repeat(level),
        row["label"].as_str().unwrap_or(""),
        count,
        if row["cycle"] == true { " [cycle]" } else { "" },
        row["flag"]
            .as_str()
            .map_or(String::new(), |s| format!(" [{s}]"))
    );
    if let Some(rows) = row["callers"].as_array() {
        for next in rows {
            show(next, level + 1)
        }
    }
    if row["truncated"] == true {
        println!("  … truncated")
    }
}
fn main() -> ExitCode {
    match run() {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("dexfinder-rs: {e}");
            ExitCode::FAILURE
        }
    }
}
