"""Cross-check the built Wasm report using local APKs, zipalign and LLVM."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import zipfile

sdk = Path(os.getenv("ANDROID_HOME", Path.home() / "Library/Android/sdk"))
align = sdk / "build-tools" / os.getenv("BUILD_TOOLS", "36.1.0") / "zipalign"
llvm = os.getenv("LLVM_READOBJ", "llvm-readobj")
js = """
import {initSync,Package} from './dist/engine.js';
import {readFileSync} from 'node:fs';
initSync({module:readFileSync('dist/engine_bg.wasm')});
const apk=new Package(readFileSync(process.argv[1]));
process.stdout.write(apk.layout());
apk.free();
"""
files = sys.argv[1:] or ["testdata/native-demo.apk"]
counts = dict(files=0, libraries=0, segments=0, duplicates=0, invalid_ident=0)
for path in files:
    data = json.loads(subprocess.check_output(
        ["node", "--input-type=module", "-e", js, "--", path]))
    check = subprocess.run([align, "-c", "-P", "16", "-v", "4", path],
                           stdout=subprocess.PIPE, text=True, check=False)
    logs = set(s.strip() for s in check.stdout.splitlines())
    with zipfile.ZipFile(path) as archive:
        entries = [f for f in archive.infolist() if not f.is_dir()]
        counts["files"] += len(entries)
        assert len(entries) == len(data["entries"])
        for f, e in zip(entries, data["entries"]):
            assert (f.filename, f.compress_size, f.file_size) == (
                e["path"], e["packed"], e["expanded"])
        assert data["bytes"] == Path(path).stat().st_size
        assert data["bytes"] == sum(f.compress_size for f in entries) + data["overhead"]
        assert sum(f.file_size for f in entries) == data["payload"]["expanded"]
        for group in data["duplicates"]:
            assert len({hashlib.sha256(archive.read(entries[i])).digest() for i in group}) == 1
            counts["duplicates"] += 1
        assert len(data["libraries"]) == sum(f.filename.endswith(".so") for f in entries)
        for lib in data["libraries"]:
            counts["libraries"] += 1
            f = entries[lib["entry"]]
            offset = lib["data_offset"]
            if f.compress_type == zipfile.ZIP_STORED:
                assert lib["zip_aligned"] == (offset % 16384 == 0)
                status = "OK" if lib["zip_aligned"] else f"BAD - {offset % 16384}"
            else:
                assert lib["zip_aligned"] is None
                status = "OK - compressed"
            assert f"{offset} {f.filename} ({status})" in logs
            result = subprocess.run([llvm, "--program-headers", "--elf-output-style=JSON", "-"], input=archive.read(f),
                                    capture_output=True, check=False)
            result.check_returncode()
            headers = json.loads(result.stdout)[0]["ProgramHeaders"]
            loads = [h["ProgramHeader"] for h in headers
                     if h["ProgramHeader"]["Type"]["Name"] == "PT_LOAD"]
            elf = lib["elf"]
            if elf is None:
                # LLVM can print program headers even for an invalid EI_VERSION.
                # The browser must not count such libraries as passing.
                assert archive.read(f)[6] != 1 and lib["status"] in ("unknown", "outside")
                counts["invalid_ident"] += 1
                continue
            assert len(loads) == len(elf["loads"])
            counts["segments"] += len(loads)
            for row, seg in zip(loads, elf["loads"]):
                for field, name in [("Offset", "offset"), ("VirtualAddress", "address"),
                                    ("FileSize", "file_size"), ("MemSize", "memory_size"),
                                    ("Alignment", "align")]:
                    assert row[field] == seg[name]
                size = row["Alignment"]
                assert seg["aligned"] == (size >= 16384 and size & (size - 1) == 0
                    and (row["VirtualAddress"] - row["Offset"]) % size == 0)
            assert elf["aligned"] == all(s["aligned"] for s in elf["loads"])
print(len(files), "APKs verified", counts)
