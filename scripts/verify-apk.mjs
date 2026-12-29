// Local cross-check against Android SDK tools. Arguments are file paths, never URLs.
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { join } from "node:path";
import assert from "node:assert/strict";
import { initSync, Package, FileHasher } from "../dist/engine.js";
initSync({ module: readFileSync("dist/engine_bg.wasm") });
const sdk =
  process.env.ANDROID_HOME || join(process.env.HOME, "Library/Android/sdk");
const directory = join(sdk, "build-tools", process.env.BUILD_TOOLS || "36.1.0");
const args = process.argv.slice(2);
let passed = 0;
for (const [n, file] of (args.length
  ? args
  : [
      "testdata/demo-signed.apk",
      "testdata/multi-signer.apk",
      "testdata/v1-only.apk",
      "testdata/v2-only.apk",
    ]
).entries()) {
  const data = readFileSync(file);
  const pkg = new Package(data);
  try {
    const result = JSON.parse(pkg.inspect());
    const v1 = file.endsWith("v1-only.apk");
    const print = execFileSync(
      join(directory, "apksigner"),
      [
        "verify",
        ...(v1 ? ["--min-sdk-version", "21", "--max-sdk-version", "23"] : []),
        "--print-certs",
        file,
      ],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
    // apksigner uses SDK ranges for rotated keys. Exclude source stamp signers.
    for (const algo of ["sha256", "sha1", "md5"]) {
      const label = { sha256: "SHA-256", sha1: "SHA-1", md5: "MD5" }[algo];
      const fps = Array.from(
        print.matchAll(
          new RegExp(
            "^Signer (?:#\\d+|\\(minSdkVersion=\\d+, maxSdkVersion=\\d+\\)) certificate " +
              label +
              " digest: ([a-f0-9]+)",
            "gim",
          ),
        ),
        (m) => m[1].toLowerCase(),
      );
      assert(
        fps.length &&
          fps.every((fp) =>
            result.signing.signers.some((s) => s.fingerprints[algo] === fp),
          ),
        label,
      );
    }
    const badging = execFileSync(
      join(directory, "aapt2"),
      ["dump", "badging", file],
      {
        encoding: "utf8",
        maxBuffer: 8 * 1024 * 1024,
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    const id = badging.match(/package: name='([^']+)' versionCode='([^']+)'/);
    assert(
      id &&
        result.manifest?.package === id[1] &&
        result.manifest.versionCode === id[2],
      "manifest",
    );
    const hash = new FileHasher();
    for (let off = 0; off < data.length; off += 524287)
      hash.update(data.subarray(off, off + 524287));
    for (const [algo, value] of Object.entries(JSON.parse(hash.finish())))
      assert.equal(value, createHash(algo).update(data).digest("hex"));
    console.log(
      "OK",
      n + 1,
      "signers",
      result.signing.signers.length,
      "DEX",
      result.dex,
      "ABIs",
      Object.keys(result.abis).length,
      "icon",
      !!result.icon,
      "unreadable",
      result.signing.unreadable.join(","),
    );
    passed++;
  } catch (e) {
    console.log(
      "Check",
      n + 1,
      e.code || "error",
      e.code === "ERR_ASSERTION"
        ? e.message.slice(0, 30)
        : "SDK or parsing failed",
    );
  } finally {
    pkg.free();
  }
}
console.log(
  "SDK + file hash cross-checks passed:",
  passed,
  "/",
  args.length || 4,
);
if (passed !== (args.length || 4)) process.exitCode = 1;
