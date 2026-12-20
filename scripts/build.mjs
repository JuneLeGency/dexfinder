import {
  cpSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
  mkdtempSync,
  renameSync,
  rmSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
const run = (cmd, args, env = {}) =>
  execFileSync(cmd, args, {
    stdio: "inherit",
    env: { ...process.env, ...env },
  });
mkdirSync("target", { recursive: true });
const dir = mkdtempSync("target/web-");
const copy = (from, to) => cpSync(from, dir + "/" + to, { recursive: true });
const read = (f) => readFileSync(f, "utf8");
copy("web", ".");
run("cargo", [
  "build",
  "--release",
  "--locked",
  "--lib",
  "--target",
  "wasm32-unknown-unknown",
]);
const bindgen = "target/wasm-tools/bin/wasm-bindgen";
run(existsSync(bindgen) ? bindgen : "wasm-bindgen", [
  "target/wasm32-unknown-unknown/release/dexfinder_rs.wasm",
  "--target",
  "web",
  "--no-typescript",
  "--out-name",
  "engine",
  "--out-dir",
  dir,
]);
for (const file of ["web.mjs", "_chunks/core.mjs", "unkernel.wasm"])
  copy("node_modules/unkernel/dist/" + file, "vm/" + file);
for (const file of ["THIRD-PARTY.md", "LICENSE", "LICENSE-MIT"])
  copy("node_modules/unkernel/" + file, "vm/" + file + ".txt");
copy("LICENSE", "license.txt");
copy("node_modules/lucide-static/LICENSE", "icons.txt");
copy("testdata/test.apk", "sample.bin");
copy("testdata/test_mapping_slim.txt", "sample.txt");
run(
  "go",
  [
    "build",
    "-trimpath",
    "-ldflags=-s -w",
    "-o",
    dir + "/vm/dexfinder.bin",
    "./cmd/dexfinder",
  ],
  {
    GOCACHE: resolve("target/go-cache"),
    GOOS: "linux",
    GOARCH: "arm64",
    CGO_ENABLED: "0",
  },
);
const html = dir + "/index.html";
writeFileSync(
  html,
  read(html).replace(/@icon\(([a-z0-9-]+)\)/g, (_, icon) =>
    read("node_modules/lucide-static/icons/" + icon + ".svg").replace(
      "<svg",
      '<svg aria-hidden="true"',
    ),
  ),
);
const { readdirSync } = await import("node:fs");
const assets = readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile())
  .map((e) => e.parentPath.slice(dir.length) + "/" + e.name)
  .sort();
const hash = createHash("sha256");
for (const f of assets) hash.update(f).update(readFileSync(dir + f));
const sw = dir + "/sw.js";
writeFileSync(
  sw,
  read(sw)
    .replace("__VERSION__", hash.digest("hex").slice(0, 16))
    .replace(
      '"__ASSETS__"',
      JSON.stringify(
        assets.filter(
          (f) => !["/sw.js", "/_headers", "/index.html"].includes(f),
        ),
      ),
    ),
);
if (existsSync("dist")) rmSync("dist", { recursive: true });
renameSync(dir, "dist");
