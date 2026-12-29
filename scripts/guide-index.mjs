// Verify deployed guide artifacts before notifying IndexNow. The ownership
// proof is a public file, independent of all deployment and analytics secrets.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
import { guideKeys, guidePath, guideImage } from "../web/guides.js";
import { languages } from "../web/locale.js";
const origin = "https://dexfinder.letvr.com";
const state = "target/indexnow-guides.json";
const last = existsSync(state) ? JSON.parse(readFileSync(state)) : {};
const hashes = {},
  urlList = [];
const paths = guideKeys.flatMap((k) =>
  languages.map((lang) => [guidePath(k, lang), guideImage(k, lang)]),
);
async function verify(path, file = path) {
  const bytes = readFileSync("dist" + file);
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(origin + path, {
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(20000),
      });
      assert.equal(response.status, 200, path);
      assert(
        !/noindex/i.test(response.headers.get("X-Robots-Tag") || ""),
        path,
      );
      assert(
        bytes.equals(Buffer.from(await response.arrayBuffer())),
        "Deployed bytes differ for " + path,
      );
      return bytes;
    } catch (e) {
      if (attempt === 5) throw e;
      await delay(3000);
    }
  }
}
const keyLocation = origin + "/indexnow.txt";
const key = (await verify("/indexnow.txt")).toString().trim();
assert.match(key, /^[a-f0-9]{32}$/);
const sitemap = (await verify("/sitemap.xml")).toString();
for (const [path, image] of paths) {
  const url = origin + path;
  assert(sitemap.includes("<loc>" + url + "</loc>"));
  const [html, png] = await Promise.all([
    verify(path, path + "index.html"),
    verify(image),
  ]);
  hashes[url] = createHash("sha256").update(html).update(png).digest("hex");
  if (last[url] !== hashes[url]) urlList.push(url);
}
console.log(
  paths.length,
  "live guide pages and preview images verified,",
  urlList.length,
  "new or changed.",
);
if (process.argv.includes("--submit") && urlList.length) {
  const response = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(30000),
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      host: new URL(origin).host,
      key,
      keyLocation,
      urlList,
    }),
  });
  assert(
    [200, 202].includes(response.status),
    "IndexNow returned " + response.status,
  );
  writeFileSync(state, JSON.stringify(hashes, null, 2));
  console.log("IndexNow accepted", response.status);
}
