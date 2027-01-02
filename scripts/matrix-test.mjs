// Optional integration check against the locally built LetVR toolbox.
// Never send synthetic events (or fixture content) to either production origin.
import { chromium } from "playwright";
import { readFileSync, existsSync, statSync } from "node:fs";
import { resolve, sep } from "node:path";
import assert from "node:assert/strict";
import { toolUrl } from "../web/locale.js";
const dest = "https://letvr.com";
const dex = "https://dexfinder.letvr.com";
const dirs = new Map([
  [dex, resolve("dist")],
  [dest, resolve(process.env.TOOLBOX_DIST || "../sites/toolbox/dist")],
]);
const analytics = "../sites/analytics";
const pages = JSON.parse(readFileSync(analytics + "/src/pages.json"));
const { validateEvent } = await import(
  "../" + analytics + "/src/event-schema.mjs"
);
const { summarizeUsage } = await import(
  "../" + analytics + "/src/usage-report.mjs"
);
const { referralRows } = await import(
  "../" + analytics + "/dashboard/referrals.js"
);
const browser = await chromium.launch({
  args: ["--host-resolver-rules=MAP events.letvr.com ~NOTFOUND"],
});
try {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 840 },
    serviceWorkers: "block",
  });
  const events = [],
    errors = [];
  ctx.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
  // Same local-only browser contract as the station-wide referral suite.
  await ctx.addInitScript(
    () =>
      navigator.webdriver &&
      Object.defineProperty(navigator, "webdriver", { get: () => false }),
  );
  await ctx.addInitScript(() => {
    const original = window.fetch.bind(window);
    window.fetch = (url, init) =>
      String(url).startsWith("https://events.letvr.com/")
        ? original(url, { ...init, keepalive: false })
        : original(url, init);
  });
  await ctx.route("**/*", async (r) => {
    const req = r.request(),
      u = new URL(req.url());
    if (u.origin === "https://events.letvr.com") {
      const origin = req.headers().origin;
      const headers = {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Allow-Methods": "OPTIONS, POST",
      };
      if (req.method() === "OPTIONS")
        return r.fulfill({ status: 204, headers });
      if (u.search === "?load=1") {
        assert(["entry", "page"].includes(req.postData()));
        assert.equal(req.headers().referer, undefined);
        return r.fulfill({ status: 204, headers });
      }
      for (const data of [JSON.parse(req.postData())].flat()) {
        if (
          !validateEvent(data, origin, pages) ||
          req.headers().referer ||
          /never-send|libmodern|liblegacy|arm64-v8a|com\.test\.dexfinder|LocationManager|\.apk|\.txt/.test(
            req.postData(),
          )
        )
          errors.push(
            "Invalid/private event " + data.event + " " + data.feature,
          );
        events.push({ ...data, received: Date.now(), measurement_version: 4 });
      }
      return r.fulfill({ status: 202, headers, json: { ok: true } });
    }
    const dir = dirs.get(u.origin);
    if (!dir) return r.fulfill({ body: "", contentType: "text/javascript" });
    const file = resolve(
      dir,
      "." + u.pathname + (u.pathname.endsWith("/") ? "index.html" : ""),
    );
    if (
      !file.startsWith(dir + sep) ||
      !existsSync(file) ||
      !statSync(file).isFile()
    )
      return r.fulfill({ status: 404 });
    return r.fulfill({ path: file });
  });
  const count = (key, stage) =>
    events.filter((e) => e.feature === key && e.event === "ref_" + stage)
      .length;
  async function check(key, stage) {
    for (let i = 0; i < 80 && !count(key, stage); i++)
      await new Promise((r) => setTimeout(r, 50));
    assert.equal(count(key, stage), 1, key + " " + stage);
  }
  const p = await ctx.newPage();
  p.setDefaultTimeout(9000);
  await p.goto(dex + "/zh/?via=indie_dex&query=never-send");
  await check("indie_dex", "land");
  assert(!p.url().includes("via="));
  await p.locator("#sample").click();
  await p.locator(".row").first().click();
  await p.locator("#tree .root").waitFor();
  assert.equal(count("indie_dex", "goal"), 0);
  await p.locator("#reset").click();
  await p.setInputFiles("#apk", {
    name: "never-send.apk",
    mimeType: "application/octet-stream",
    buffer: readFileSync("testdata/test.apk"),
  });
  await p.locator("#start").click();
  await check("indie_dex", "goal");
  await p.fill("#query", "requestLocationUpdates");
  await p.locator("#matches").filter({ hasText: "3 项结果" }).waitFor();
  await p.selectOption("#language", "ja");
  assert.equal(
    new URL(await p.locator("[data-via=dex_json]").getAttribute("href"))
      .pathname,
    "/json-formatter/",
  );
  await p.selectOption("#language", "zh");
  await Promise.all([p.waitForEvent("download"), p.locator("#export").click()]);
  for (const [slot, id] of Object.entries({
    dex_export: "json",
    dex_compare: "diff",
    dex_json: "json",
    dex_diff: "diff",
    dex_indie: "indie",
  })) {
    const link = p.locator('[data-via="' + slot + '"]');
    await link.scrollIntoViewIfNeeded();
    await check(slot, "seen");
    const url = new URL(toolUrl(id, "zh"));
    url.searchParams.set("via", slot);
    assert.equal(await link.getAttribute("href"), url.href);
    const [target] = await Promise.all([
      ctx.waitForEvent("page"),
      link.click(),
    ]);
    await target.waitForLoadState("load");
    await check(slot, "click");
    await check(slot, "land");
    assert.equal(target.url(), toolUrl(id, "zh"));
    assert.equal(await target.evaluate(() => document.referrer), "");
    assert.equal(count(slot, "goal"), 0);
    assert.notEqual(
      events.find((e) => e.feature === slot && e.event === "ref_land").view_id,
      events.find((e) => e.feature === slot && e.event === "ref_click").view_id,
    );
    if (id === "indie") {
      const guidesLink = target.locator("[data-via=indie_guides]");
      await guidesLink.scrollIntoViewIfNeeded();
      await check("indie_guides", "seen");
      const [reader] = await Promise.all([
        ctx.waitForEvent("page"),
        guidesLink.click(),
      ]);
      await check("indie_guides", "land");
      assert.equal(reader.url(), dex + "/zh/guides/");
      assert.equal(count("indie_guides", "goal"), 0);
      await reader.click("[data-guide=align]");
      await check("indie_guides", "goal");
      await reader.waitForSelector(".caseG[hidden]", { state: "attached" });
      await reader.locator(".tabsG button").nth(1).click();
      await reader.bringToFront();
      await reader.mouse.move(150, 500);
      await reader.mouse.wheel(0, 16000);
      for (
        let i = 0;
        i < 60 && !events.some((e) => e.action === "read_90");
        i++
      )
        await reader.waitForTimeout(50);
      assert.equal(events.filter((e) => e.action === "read_90").length, 1);
      await reader.locator(".tryG [data-sample]").click();
      await reader.locator(".library").first().waitFor();
      await reader.goBack();
      await reader.locator(".leadG [data-open=align]").click();
      await reader.locator("#sample").waitFor();
      await reader.close();
      for (const key of [
        "guide_index",
        "guide_16k",
        "guide_case",
        "try_align",
        "go_align",
      ])
        assert(
          events.some((e) => e.feature === key),
          key,
        );
      assert(
        events.some(
          (e) =>
            e.event === "reading_progress" &&
            e.action === "read_90" &&
            e.feature === "guide_16k",
        ),
      );
      const slot16 = target.locator("[data-via=indie_16k]");
      await slot16.scrollIntoViewIfNeeded();
      await check("indie_16k", "seen");
      const [tab] = await Promise.all([
        ctx.waitForEvent("page"),
        slot16.click(),
      ]);
      await check("indie_16k", "land");
      assert.equal(tab.url(), dex + "/zh/16kb-check/");
      await tab.click("#sample");
      await tab.locator(".library").first().waitFor();
      assert.equal(count("indie_16k", "goal"), 0);
      await tab.click("#reset");
      await tab.setInputFiles("#apk", "testdata/native-demo.apk");
      await tab.click("#start");
      await check("indie_16k", "goal");
      await tab.click(".fileFilters button");
      await tab.click("#viewNav [data-view-link=so]");
      await tab.selectOption(".fileFilters select", "arm64-v8a");
      await tab.locator(".library summary").first().click();
      await tab.click("#viewNav [data-view-link=weight]");
      await tab.click("[data-basis=expanded]");
      await tab.fill(".fileFilters input", "never-send");
      await tab.selectOption(".fileFilters select", "assets");
      await Promise.all([tab.waitForEvent("download"), tab.click("#toolSave")]);
      await tab.close();
      for (const key of [
        "page_16k",
        "tab_so",
        "tab_weight",
        "size_basis",
        "abi_filter",
        "issues_only",
        "so_detail",
        "size_filter",
      ])
        assert(
          events.some((e) => e.feature === key),
          key,
        );
      assert.equal(
        events.filter(
          (e) =>
            e.event === "operation_completed" &&
            ["so_analysis", "page_16k", "apk_size"].includes(e.feature),
        ).length,
        1,
      );
      await target
        .locator('[data-indie] a[href*="llm-api-pricing"]')
        .first()
        .click();
    } else {
      await target.locator("[data-sample]").first().click();
      if (id === "json") {
        await target.fill("[data-json-formatter] [data-input]", "{invalid");
        await target.click("[data-format]");
        await target.locator("[data-json-formatter] [data-error]").waitFor();
        assert.equal(count(slot, "goal"), 0);
        await target.fill(
          "[data-json-formatter] [data-input]",
          '{"never-send":42}',
        );
        await target.click("[data-format]");
        await target.click("[data-format]");
      } else {
        assert.equal(count(slot, "goal"), 0);
        await target.fill("[data-old]", "old never-send");
        await target.fill("[data-new]", "new never-send");
        await target.click("[data-compare]");
        await target.click("[data-compare]");
      }
    }
    await check(slot, "goal");
    await target.close();
    await p.bringToFront();
    assert.equal(await p.inputValue("#query"), "requestLocationUpdates");
  }
  await p.locator("#viewNav [data-view-link=hash]").click();
  const hashLink = p.locator("[data-via=dex_hash]");
  const [hashTab] = await Promise.all([
    ctx.waitForEvent("page"),
    hashLink.click(),
  ]);
  await check("dex_hash", "land");
  assert.equal(count("dex_hash", "goal"), 0);
  await hashTab.fill("[data-hash] [data-text]", "never-send");
  await check("dex_hash", "goal");
  const [certTab] = await Promise.all([
    ctx.waitForEvent("page"),
    hashTab.locator("[data-via=hash_cert]").click(),
  ]);
  await check("hash_cert", "land");
  assert.equal(certTab.url(), dex + "/zh/apk-signature/");
  await certTab.click("#sample");
  await certTab.locator(".digestLine").first().waitFor();
  assert.equal(count("hash_cert", "goal"), 0);
  await certTab.click("#reset");
  await certTab.setInputFiles("#apk", "testdata/demo-signed.apk");
  await certTab.click("#start");
  await check("hash_cert", "goal");
  await certTab.close();
  await hashTab.close();
  await p.bringToFront();
  const report = Object.fromEntries(
    ["dexfinder", "toolbox"].map((site) => [
      site,
      summarizeUsage(
        events.filter((e) => e.site === site),
        0,
        Date.now() + 1,
      ),
    ]),
  );
  const guideRows = report.dexfinder.rows.filter(
    (r) => r.guide_entries?.guide_16k,
  );
  assert.equal(guideRows.length, 1);
  for (const k of ["guide_depth", "guide_tools", "guide_demos"])
    assert.equal(guideRows[0][k].guide_16k, 1, k);
  const rows = referralRows(report, "dexfinder").filter((r) =>
    [
      "dex_export",
      "dex_compare",
      "dex_json",
      "dex_diff",
      "dex_indie",
      "dex_hash",
      "hash_cert",
      "indie_16k",
      "indie_guides",
    ].includes(r.slot),
  );
  assert.equal(rows.length, 9);
  for (const r of rows) {
    // The return trip opens another DexFinder page. Each page may see a slot once.
    const seen = events.filter(
      (e) => e.feature === r.slot && e.event === "ref_seen",
    );
    assert(seen.length >= 1);
    assert.equal(seen.length, new Set(seen.map((e) => e.view_id)).size);
    assert.equal(r.counts.seen, seen.length);
    for (const stage of ["click", "land", "goal"])
      assert.equal(r.counts[stage], 1, r.slot + " " + stage);
    console.log(r.slot, "OK: seen, click, land, goal");
  }
  await p.locator("#privacy").click();
  await p.locator(".preference input").first().uncheck();
  assert.equal(
    await p
      .locator("[data-via]")
      .evaluateAll((links) =>
        links.some((a) => new URL(a.href).searchParams.has("via")),
      ),
    false,
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS: opt-out, separate page identities, no sample/invalid result counted, no private values",
  );
} finally {
  await browser.close();
}
