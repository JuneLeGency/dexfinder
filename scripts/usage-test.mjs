import { views, pathFor, preview } from "../web/tools.js";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import {
  languages,
  words,
  examples,
  groups,
  tools,
  toolUrl,
} from "../web/locale.js";
const origin = "https://dexfinder.letvr.com";
const storage = new Map(),
  requests = [];
const nav = { onLine: true };
Object.defineProperty(globalThis, "navigator", {
  value: nav,
  configurable: true,
});
const mocks = {
  location: new URL(origin + "/ja/?from=github-pages&query=never-send-this"),
  document: { referrer: "https://lets.example/path/never-send-this" },
  localStorage: {
    getItem: (key) => storage.get(key),
    setItem: (k, v) => storage.set(k, v),
  },
  setInterval: () => {},
  addEventListener: () => {},
  fetch: async (url, options) => {
    assert.equal(options.credentials, "omit");
    assert.equal(options.referrerPolicy, "no-referrer");
    assert.ok(!options.body.includes("never-send-this"));
    assert.match(url, /^https:\/\/events\.letvr\.com\/v1\/(events|erase)$/);
    for (const payload of [JSON.parse(options.body)].flat()) requests.push({ url, payload });
    return { ok: true, status: 202 };
  },
};
for (const [key, value] of Object.entries(mocks))
  Object.defineProperty(globalThis, key, { value, configurable: true });
const usage = await import("../web/usage.js");
for (const [key, flag] of [
  ["webdriver", true],
  ["doNotTrack", "1"],
  ["globalPrivacyControl", true],
  ["onLine", false],
]) {
  nav[key] = flag;
  usage.initUsage("zh");
  assert.equal(requests.length, 0);
  delete nav[key];
  nav.onLine = true;
}
usage.initUsage("ja");
usage.initUsage("en");
usage.interact("never-send-this");
await new Promise(resolve => setTimeout(resolve, 210));
assert.equal(requests.length, 1);
const page = requests[0].payload;
assert.equal(page.feature, "github_pages");
assert.equal(page.event, "page_viewed");
const done = usage.start("analyze");
done();
done("error");
usage.start("sample")("cancel");
usage.start("search_field")("empty");
usage.start("verify")("error");
usage.action("export");
usage.action("copy_signature", true);
usage.outbound("shots");
usage.outbound("apkguard");
await new Promise(resolve => setTimeout(resolve, 210));
assert(
  requests.some(
    (r) =>
      r.payload.event === "content_action" && r.payload.feature === "apkguard",
  ),
);
for (const slot of [
  "dex_json",
  "dex_diff",
  "dex_dev",
  "dex_indie",
  "dex_export",
  "dex_compare",
]) {
  globalThis.letvrSink("ref_seen", slot);
  globalThis.letvrSink("ref_click", slot);
}
globalThis.letvrSink("ref_click", "never-send-this");
await new Promise(resolve => setTimeout(resolve, 210));
assert.equal(requests.filter((r) => r.payload.event === "ref_click").length, 6);
for (const [key, v] of Object.entries(views)) {
  if (key !== "find") {
    usage.interact("tab_" + key);
    usage.start(v.feature)();
  }
}
usage.action("copy_cert", true);
usage.action("copy_hash", true);
usage.action("save_report");
await new Promise(resolve => setTimeout(resolve, 210));
const events = requests.map((r) => r.payload);
assert.equal(
  events.filter((e) => e.event === "operation_completed").length,
  Object.keys(views).length,
);
for (const event of [
  "search_no_results",
  "operation_cancelled",
  "error_observed",
  "content_action",
  "result_action",
])
  assert(events.find((e) => e.event === event));
assert.equal(storage.size, 0);
const schemaPath = "../sites/analytics/src/event-schema.mjs";
const validate = existsSync(schemaPath)
  ? (await import("../" + schemaPath)).validateEvent
  : null;
for (const e of events) {
  assert.equal(e.locale, "ja");
  assert.equal(e.site, "dexfinder");
  assert.equal(e.visitor_id, page.view_id);
  assert.equal(e.session_id, page.view_id);
  if (validate) assert.deepEqual(validate(e, origin, { dexfinder: [""] }), e);
}
usage.preferences(false, false);
usage.interact("guide");
usage.preferences(true, true);
usage.interact("guide");
assert.equal(requests.length, events.length);
await usage.erase();
assert.deepEqual(requests.at(-1).payload, {
  visitor_id: page.view_id,
  site: "dexfinder",
});
assert(!usage.privacy().allowed);
assert(![...storage.values()].includes(page.view_id));
for (const lang of languages) {
  const page = readFileSync("dist/" + lang + "/index.html", "utf8");
  assert(!/\{\{\w+\}\}|@icon\(|@t\(/.test(page));
  assert(page.includes('rel="canonical" href="' + origin + "/" + lang + '/"'));
  for (const key of groups.main) {
    assert(page.includes('data-via="' + tools[key].slot + '"'));
  }
  assert(page.includes('data-via="dex_export"'));
  assert(page.includes('data-via="dex_compare"'));
  assert(
    page.includes("role=dev&amp;lang=" + (lang === "zh" ? "zh-CN" : lang)),
  );
  assert(existsSync("dist/share-" + lang + ".png"));
  for (const key of Object.keys(words))
    assert(words[key][languages.indexOf(lang)], key + " " + lang);
  for (const [id] of examples) assert(page.includes('data-demo="' + id + '"'));
  for (const key of Object.keys(tools)) {
    const u = new URL(toolUrl(key, lang));
    assert.equal(u.protocol, "https:");
    assert(
      [
        "letvr.com",
        "apkguard.letvr.com",
        "apprank.letvr.com",
        "imgc.letvr.com",
        "ainews.letvr.com",
        "vr.letvr.com",
      ].includes(u.hostname),
    );
    assert.equal(
      u.search,
      key === "market"
        ? "?view=workspace&role=dev&lang=" + (lang === "zh" ? "zh-CN" : lang)
        : "",
    );
    assert(page.includes(u.origin + u.pathname));
  }
}
console.log(
  "✓ locale pages, demo links, privacy exclusions, v4 events and deletion",
  validate ? "(validated with local collector schema)" : "",
);

const sitemap = readFileSync("dist/sitemap.xml", "utf8");
for (const key of Object.keys(views))
  for (const lang of languages) {
    const path = pathFor(key, lang),
      html = readFileSync("dist" + path + "index.html", "utf8");
    assert(!/\{\{\w+\}\}|@icon\(|@t\(/.test(html));
    assert(sitemap.includes("<loc>" + origin + path + "</loc>"));
    assert(html.includes('rel="canonical" href="' + origin + path + '"'));
    for (const other of languages)
      assert(html.includes('href="' + origin + pathFor(key, other) + '"'));
    const schema = JSON.parse(
      html.match(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
      )[1],
    );
    assert.equal(schema.url, origin + path);
    assert(html.includes(origin + preview(key, lang)));
    assert(existsSync("dist" + preview(key, lang)));
    assert(html.includes('data-view="' + key + '"'));
    if (key !== "find")
      assert(html.includes(words[key + "Headline"][languages.indexOf(lang)]));
  }
console.log(
  "✓ 24 routes with canonical URLs, alternate languages and structured data",
);

import { guideKeys, guidePath, guideImage } from "../web/guides.js";
import { initSync, Package } from "../dist/engine.js";
initSync({ module: readFileSync("dist/engine_bg.wasm") });
const sample = new Package(readFileSync("dist/sample.bin"));
const report = JSON.parse(sample.layout());
const index = sample.index("", "");
const dex = JSON.parse(index.summary()).files[0];
const facts = {
  align: [report.libraries[0].data_offset, report.libraries[1].data_offset],
  weight: [
    report.bytes,
    report.payload.count,
    report.payload.packed,
    report.overhead,
    ...["packed", "expanded"].flatMap((k) => [
      report.categories.bytecode[k],
      report.categories.resources[k],
    ]),
  ],
  dex: [
    dex.method_ids,
    dex.defined_methods,
    dex.invoke_sites,
    65536 - dex.method_ids,
  ],
};
assert.equal(
  report.entries[report.libraries[1].entry].path,
  "lib/arm64-v8a/liblegacy.so",
);
assert(report.libraries[1].elf.loads.every((s) => s.align === 4096));
assert.equal(report.libraries[1].zip_aligned, true);
assert.equal(report.libraries[2].issue, "compressedConflict");
index.free();
sample.free();
const titles = new Set();
for (const lang of languages) {
  for (const tool of Object.keys(views)) {
    const html = readFileSync(
      "dist" + pathFor(tool, lang) + "index.html",
      "utf8",
    );
    for (const key of guideKeys)
      assert(html.includes('href="' + guidePath(key, lang) + '"'));
  }
  for (const key of guideKeys) {
    const url = origin + guidePath(key, lang),
      html = readFileSync("dist" + guidePath(key, lang) + "index.html", "utf8");
    assert(!/undefined|\{\{\w+\}\}|@icon\(|@t\(/.test(html));
    assert.equal([...html.matchAll(/<h1>/g)].length, 1);
    titles.add(html.match(/<title>(.*?)<\/title>/)[1]);
    assert(sitemap.includes("<loc>" + url + "</loc>"));
    assert(html.includes('rel="canonical" href="' + url + '"'));
    for (const l of languages)
      assert(html.includes('href="' + origin + guidePath(key, l) + '"'));
    assert(
      html.includes(
        'hreflang="x-default" href="' + origin + guidePath(key, "en") + '"',
      ),
    );
    assert(
      existsSync("dist" + guideImage(key, lang)) &&
        html.includes(origin + guideImage(key, lang)),
    );
    const [item, crumbs] = JSON.parse(
      html.match(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
      )[1],
    )["@graph"];
    assert.equal(item.url, url);
    assert.equal(crumbs.itemListElement.at(-1).item, url);
    if (key === "home") {
      assert.equal(item.hasPart.length, 3);
      continue;
    }
    assert.equal(item["@type"], "TechArticle");
    assert(
      item.citation.length >= 3 &&
        item.citation.every((s) => html.includes('href="' + s + '"')),
    );
    for (const n of facts[key])
      assert(html.includes(n.toLocaleString("en-US")), key + " " + n);
  }
}
assert.equal(titles.size, guideKeys.length * languages.length);
assert.equal(
  [...sitemap.matchAll(/<loc>/g)].length,
  (Object.keys(views).length + guideKeys.length) * languages.length,
);
console.log(
  "✓ 12 localized guide routes, structured data, tool links and sample figures verified against Wasm",
);
