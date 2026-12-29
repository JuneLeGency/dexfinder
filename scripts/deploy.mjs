import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const site = "https://dexfinder.letvr.com/";
const project = "dexfinder-letvr";
const checkOnly = process.argv[2] === "--verify";
const { CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, SITE_URL, ...base } =
  process.env;
const run = (cmd, args, env = {}) =>
  execFileSync(cmd, args, { stdio: "inherit", env: { ...base, ...env } });

if (!checkOnly) {
  if (!CLOUDFLARE_ACCOUNT_ID)
    throw Error("Set CLOUDFLARE_ACCOUNT_ID before deployment");
  run("cargo", ["fmt", "--check"]);
  run("cargo", ["clippy", "--locked", "--all-targets", "--", "-D", "warnings"]);
  run("cargo", ["test", "--locked"]);
  run("go", ["test", "./..."], { GOCACHE: resolve("target/go-cache") });
  run(process.execPath, ["scripts/build.mjs"]);
  run(process.execPath, ["scripts/usage-test.mjs"]);
  run(process.execPath, ["scripts/browser-test.mjs"]);

  const token =
    CLOUDFLARE_API_TOKEN ||
    readFileSync(join(homedir(), ".cf-token"), "utf8").trim();
  if (!token) throw Error("Missing Cloudflare token");
  run(
    "wrangler",
    ["pages", "deploy", "dist", "--project-name", project, "--branch", "main"],
    {
      CLOUDFLARE_ACCOUNT_ID,
      CLOUDFLARE_API_TOKEN: token,
      WRANGLER_SEND_METRICS: "false",
    },
  );
}

// A working, older release could pass the browser checks during propagation.
async function compare(path) {
  const r = await fetch(new URL(path, site), {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) throw Error(path + " returned HTTP " + r.status);
  if (
    path.endsWith(".wasm") &&
    !r.headers.get("content-type")?.startsWith("application/wasm")
  )
    throw Error("Unexpected WebAssembly MIME type");
  if (!Buffer.from(await r.arrayBuffer()).equals(readFileSync("dist/" + path)))
    throw Error(path + " differs from the tested build");
}

for (let attempt = 1; ; attempt++) {
  try {
    await compare("sw.js");
    await Promise.all(
      [
        "app.js",
        "locale.js",
        "usage.js",
        "letvr.js",
        "worker.js",
        "engine_bg.wasm",
        "tools.css",
        "guide.css",
        "guides.js",
        "guide.js",
        "privacy.js",
        "tools.js",
        "reports.js",
        "layout-report.js",
        "layout-copy.js",
        "sample.bin",
        "digest.js",
        "sitemap.xml",
      ].map(compare),
    );
    break;
  } catch (err) {
    if (attempt === 20) throw err;
    console.warn(err.message, "Retrying after 5 seconds.");
    await delay(5000);
  }
}
run(process.execPath, ["scripts/browser-test.mjs"], { SITE_URL: site });
console.log(
  "Production verified",
  site,
  readFileSync("dist/sw.js", "utf8").split("\n")[0],
);
