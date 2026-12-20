"""Run from the project root after building both release binaries."""

import json
import sys
import statistics
import subprocess
import time
import zipfile
from pathlib import Path

go = "target/dexfinder-go"
rust = "target/release/dexfinder-rs"
sample = "testdata/test.apk"
multi = "target/repeated-16.apk"
mapping = "testdata/test_mapping.txt"

with (
    zipfile.ZipFile(sample) as apk,
    zipfile.ZipFile(multi, "w", zipfile.ZIP_DEFLATED) as archive,
):
    for k in range(1, 17):
        archive.writestr(f"classes{k if k > 1 else ''}.dex", apk.read("classes.dex"))


def invoke(binary, file, options, capture=False):
    return subprocess.run(
        [binary, "--dex-file", file, *options],
        check=True,
        stderr=subprocess.DEVNULL,
        stdout=subprocess.PIPE if capture else subprocess.DEVNULL,
    ).stdout


def normalize(rows):
    return {
        r["api"]: (
            r["count"],
            sorted((c["method"], c["occurrences"]) for c in r["callers"]),
        )
        for r in rows
    }


for file in sys.argv[1:] or [sample, multi]:
    opts = ["--format", "json", "--scope", "callee"]
    baseline = json.loads(invoke(go, file, opts, True))
    port = json.loads(invoke(rust, file, opts, True))
    expected = normalize(baseline.get("methods", []) + baseline.get("fields", []))
    actual = normalize(port["results"])
    assert expected == actual, (
        len(expected),
        len(actual),
        list(expected.keys() ^ actual.keys())[:3],
    )
    print(file, len(expected), "matched signatures and caller counts")
    for opts in [
        ["--stats"],
        ["--query", "requestLocationUpdates", "--scope", "callee", "--format", "json"],
        ["--stats", "--mapping", mapping],
    ]:
        if "--mapping" in opts and file not in [sample, multi]:
            continue
        if "--query" in opts:
            base = json.loads(invoke(go, file, opts, True))
            refs = normalize(base.get("methods", []) + base.get("fields", []))
            assert refs == normalize(
                json.loads(invoke(rust, file, opts, True))["results"]
            )
        times = {go: [], rust: []}
        for n in range(17):
            for binary in [go, rust] if n % 2 else [rust, go]:
                start = time.perf_counter()
                invoke(binary, file, opts)
                if n >= 2:
                    times[binary].append((time.perf_counter() - start) * 1000)
        a, b = [statistics.median(t) for t in times.values()]
        print(" ".join(opts), f"Go {a:.2f} ms | Rust {b:.2f} ms | {a / b:.2f}x")
for path in (go, rust):
    print(path, Path(path).stat().st_size, "bytes")
