import { createHash } from "node:crypto";
import { guideKeys, guidePath } from "../web/guides.js";
import { pathFor } from "../web/tools.js";
import { message } from "../web/locale.js";
import { chromium, webkit } from "playwright";
import { groups, toolUrl } from "../web/locale.js";
import { serve } from "./server.mjs";
import { once } from "node:events";
import { existsSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
const remote = process.env.SITE_URL;
const srv = remote ? null : serve();
if (srv) await once(srv, "listening");
const url = remote || "http://127.0.0.1:" + srv.address().port;
// Count server transfers, not both sides of a service worker interception.
async function firstVerification(browser) {
  const page = await browser.newPage();
  let downloads = 0;
  const count = (req) => {
    if (req.url === "/vm/unkernel.wasm") downloads++;
  };
  srv.on("request", count);
  try {
    await page.goto(new URL("/en/?demo=method", url).href);
    await page.locator("#tree .root").waitFor();
    await page.locator("#offline[data-state=core]").waitFor();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    assert.equal(downloads, 0);
    for (const offline of [false, true]) {
      if (offline) {
        await page.context().setOffline(true);
        await page.reload();
        await page.locator("#offline[data-state=ready]").waitFor();
        await page.locator("#tree .root").waitFor();
      }
      await page.click("#verify");
      await page.locator("#content").filter({ hasText: "Verified." }).waitFor();
      await page.locator("#offline[data-state=ready]").waitFor();
      assert.equal(downloads, 1);
    }
  } finally {
    srv.off("request", count);
    await page.close();
  }
}
async function check(engine) {
  const browser = await engine.launch();
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  const errors = [],
    requests = [];
  p.on("pageerror", (e) => {
    errors.push(String(e));
    console.error(e);
  });
  p.on("console", (m) => {
    if (m.type() === "error") console.error(m.text().slice(0, 260));
  });
  ctx.on("request", (r) => requests.push([r.method(), r.url()]));
  p.setDefaultTimeout(remote ? 50000 : 12000);
  const click = (sel) => p.locator(sel).click();
  const seen = (sel, text) =>
    p
      .locator(sel)
      .filter({ hasText: text })
      .first()
      .waitFor({ state: "attached" });
  const screenshot = async (name) => {
    if (engine === chromium)
      await p.screenshot({ path: "target/" + name + ".png", fullPage: true });
  };
  const layouts = async (name) => {
    for (const width of [
      320, 360, 361, 390, 410, 411, 412, 590, 591, 720, 721, 768, 820, 821, 920,
      921, 1000, 1001, 1280, 1440,
    ]) {
      await p.setViewportSize({ width, height: 900 });
      const overflow = await p.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      if (overflow > 0) {
        console.error(
          await p.evaluate(() =>
            [...document.querySelectorAll("body *")]
              .filter((e) => e.getBoundingClientRect().right > innerWidth)
              .map((e) => [
                e.tagName,
                e.id,
                e.className.toString(),
                e.getBoundingClientRect().right,
              ])
              .slice(0, 12),
          ),
        );
      }
      assert.equal(overflow, 0, name + " overflow at " + width);
      const more = await p.locator("#more").boundingBox();
      assert(
        more && more.height >= 44 && more.width >= 44,
        name + " tools button at " + width,
      );
      const clipped = await p
        .locator(".network a, #exportTools a")
        .evaluateAll((nodes) =>
          nodes
            .filter(
              (n) =>
                n.clientWidth > 0 &&
                (n.scrollWidth > n.clientWidth + 1 || n.clientHeight < 44),
            )
            .map((n) => n.dataset.tool),
        );
      assert.deepEqual(clipped, [], name + " referral overflow at " + width);
      if (width === 390 || width === 1440) await screenshot(name + width);
    }
  };
  try {
    if (!remote && engine === chromium) {
      await firstVerification(browser);
      const old = await ctx.newPage();
      await old.route("https://junelegency.github.io/dexfinder/**", (route) =>
        route.fulfill({ path: "docs/index.html", contentType: "text/html" }),
      );
      await old.route("https://dexfinder.letvr.com/**", (route) =>
        route.fulfill({ body: "redirected", contentType: "text/plain" }),
      );
      await old.goto(
        "https://junelegency.github.io/dexfinder/?lang=ja&query=private#secret",
        { waitUntil: "commit" },
      );
      await old.waitForURL("https://dexfinder.letvr.com/ja/?from=github-pages");
      await old.close();
      requests.length = 0;
    }
    await p.goto(new URL("/zh/", url).href);
    await p.waitForFunction(() => document.documentElement.lang === "zh-CN");
    await layouts("home");
    await click("#theme");
    await screenshot("night");
    await click("#theme");
    await click("#help");
    await click("#close");
    await p
      .locator('#offline[data-state="core"]')
      .waitFor({ timeout: remote ? 90000 : 20000 });
    await p.waitForFunction(() => !!navigator.serviceWorker.controller);
    const downloaded = () =>
      requests.some(([, href]) => href.includes("/vm/unkernel.wasm"));
    assert(!downloaded(), "The home page should not download the VM");
    if (engine === chromium) {
      await ctx.setOffline(true);
      await p.reload();
      await click("#sample");
      await seen("#tree", "TestEntry");
      await click("#reset");
      assert(!downloaded(), "Offline search must run without the VM");
      await ctx.setOffline(false);
      await click("#help");
      await click("#cacheCli");
      await p
        .locator('#offline[data-state="ready"]')
        .waitFor({ timeout: remote ? 200000 : 20000 });
      assert.equal(await p.locator("#offline").textContent(), "离线就绪");
      await click("#close");
    }
    console.log(
      engine.name(),
      "core offline verified, VM requested only on demand",
    );
    if (engine === webkit && srv) {
      srv.close();
      srv.closeAllConnections();
    } else await ctx.setOffline(true);
    await p.reload();
    for (const lang of ["en", "ja", "zh"]) {
      await p.goto(new URL("/" + lang + "/", url).href);
      await p.waitForFunction(() => !!document.querySelector("#offline.ready"));
      assert.equal(await p.locator("#language").inputValue(), lang);
      assert.equal(await p.locator("article").count(), 6);
      await p.setViewportSize({ width: 320, height: 760 });
      await click("#more");
      await p.locator("#toolsTitle").waitFor();
      assert.equal(new URL(p.url()).hash, "#tools");
      await click("#moreTools summary");
      for (const key of Object.values(groups).flat()) {
        const link = p.locator('.network [data-tool="' + key + '"]');
        assert(await link.isVisible(), key);
        assert.equal(await link.getAttribute("href"), toolUrl(key, lang));
        assert.equal(await link.getAttribute("target"), "_blank");
        assert.match(await link.getAttribute("rel"), /noreferrer/);
      }
      const appRank = new URL(
        await p.locator("a[data-via=dex_dev]").getAttribute("href"),
      );
      assert.equal(appRank.origin, "https://apprank.letvr.com");
      assert.equal(appRank.searchParams.get("role"), "dev");
      assert.equal(
        appRank.searchParams.get("lang"),
        lang === "zh" ? "zh-CN" : lang,
      );
      await layouts(lang);
    }
    await click("#sample");
    assert.equal(await p.locator("#exportTools").isVisible(), false);
    await seen("#tree", "TestEntry");
    await seen("#matches", "3 项结果");
    await layouts("work");
    await p.selectOption("#language", "en");
    await seen("#matches", "Results · 3");
    await seen("#tree", "TestEntry");
    assert.equal(
      await p.locator("#query").inputValue(),
      "requestLocationUpdates",
    );
    await layouts("en-work");
    await p.selectOption("#language", "ja");
    await layouts("ja-work");
    await p.selectOption("#language", "zh");
    await click("#pick");
    await click(".preset:nth-child(2)");
    await seen("#matches", "1 项结果");
    await seen("#tree", "TestEntry");
    await click("#pick");
    await click(".preset:first-child");
    await seen("#matches", "3 项结果");
    await click("#manifest");
    await seen("#content", "ACCESS_FINE_LOCATION");
    await click("#close");
    if (engine === chromium) {
      await click("#verify");
      await seen("#content", "核验通过");
      console.log("Go ARM64", await p.locator("#content").innerText());
      await click("#close");
      await p.setInputFiles("#previous", "testdata/test.apk");
      await seen("#content", "未发现引用差异");
      await click("#close");
    }
    await p.setViewportSize({ width: 360, height: 780 });
    await click(".row:first-child");
    await seen("#tree", "MainActivity");
    await click("#style");
    await seen("#tree", "Landroid/location");
    await click("#back");
    await click("#reset");
    for (const [name, count] of [
      ["method", 3],
      ["java", 1],
      ["dex", 1],
      ["caller", 145],
      ["field", 1],
      ["string", 1],
    ]) {
      await click('[data-demo="' + name + '"]');
      await seen("#matches", count + " 项结果");
      await p.locator("#tree .root").waitFor({ state: "attached" });
      await click("#reset");
    }
    await p.goto(new URL("/ja/?demo=field", url).href);
    await seen("#tree", "SDK_INT");
    await p.selectOption("#language", "zh");
    await click("#reset");
    await p.setInputFiles("#apk", [
      "testdata/test.apk",
      "testdata/test_mapping.txt",
      "testdata/test_hidden_apis.csv",
    ]);
    await click("#start");
    await seen("#metadata", "836 个类型");
    await p.selectOption("#language", "en");
    await seen("#metadata", "Mapped types · 836");
    await p.selectOption("#language", "zh");
    await p.fill("#query", "StaticCases#<init>");
    await seen(".row", "StaticCases");
    await p.selectOption("#scope", "method");
    await seen(".row", "StaticCases");
    if (engine === chromium) {
      const event = p.waitForEvent("download");
      await click("#export");
      const d = await event;
      const json = JSON.parse(readFileSync(await d.path()));
      assert.equal(json.results[0].api, "Lbb;-><init>(I)V");
      await p.locator("#exportTools").waitFor();
      await p.setViewportSize({ width: 320, height: 760 });
      for (const key of ["json", "diff"]) {
        const link = p.locator('#exportTools [data-tool="' + key + '"]');
        assert.equal(await link.getAttribute("href"), toolUrl(key, "zh"));
        assert((await link.boundingBox()).height >= 44);
      }
      assert.equal(
        await p.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
        0,
      );
      await screenshot("after-export");
      await click("#dismissTools");
      assert(!(await p.locator("#exportTools").isVisible()));
      await click(".row:first-child");
      await Promise.all([
        p.waitForEvent("download"),
        click("#tree .root button:last-child"),
      ]);
      await p.locator("#exportTools").waitFor();
      await p.keyboard.press("Escape");
      await click("#back");
    }
    await p.fill("#query", "unlikelyMissingQuery123");
    await seen("#rows", "没有找到");
    await click("#reset");
    if (!remote && existsSync("target/androidx.zip")) {
      await p.setInputFiles("#apk", "target/androidx.zip");
      await click("#start");
      await seen("#metadata", "2 DEX");
      await seen("#metrics", "43,171");
      console.log(engine.name(), await p.locator("#metadata").innerText());
      await p.fill("#query", "requestLocationUpdates");
      await p.selectOption("#scope", "method");
      await seen("#matches", "6 项结果");
      await click("#reset");
    }
    // All guide bodies and code examples are static and readable offline.
    for (const locale of ["zh", "en", "ja"])
      for (const key of guideKeys) {
        const path = guidePath(key, locale);
        await p.goto(new URL(path, url).href);
        assert.equal(
          await p.locator("link[rel=canonical]").getAttribute("href"),
          "https://dexfinder.letvr.com" + path,
        );
        assert.equal(
          await p.locator(".langsG [aria-current]").getAttribute("href"),
          path,
        );
        assert.equal(await p.locator(".matrixG [data-via]").count(), 3);
        if (key !== "home") {
          await p
            .locator(".caseG[hidden]")
            .first()
            .waitFor({ state: "attached" });
          await p.locator(".tabsG button").nth(1).click();
          assert(await p.locator("#case-1").isVisible());
          assert.equal(await p.locator("#steps section").count(), 4);
          assert.equal(
            await p.locator(".leadG [data-open]").getAttribute("href"),
            pathFor(key, locale),
          );
        }
        for (const width of [320, 390, 768, 1024, 1280]) {
          await p.setViewportSize({ width, height: 840 });
          assert.equal(
            await p.evaluate(
              () => document.documentElement.scrollWidth - innerWidth,
            ),
            0,
            path + " " + width,
          );
        }
      }
    await click("#privacy");
    await click("#close");
    await click(".leadG [data-sample]");
    await seen("#toolPanel", "6,449");
    await click("#reset");
    // Full offline navigation across all public landing pages with no user content in URLs.
    const change = async (key) =>
      click('#viewNav [data-view-link="' + key + '"]');
    const screenFit = async (key) => {
      for (const width of [320, 390, 620, 621, 768, 1280]) {
        await p.setViewportSize({ width, height: 870 });
        assert.equal(
          await p.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          ),
          0,
          key + " " + width,
        );
        if (width === 390 || width === 1280) await screenshot(key + width);
      }
    };
    for (const lang of ["en", "ja", "zh"])
      for (const key of [
        "hash",
        "dex",
        "so",
        "align",
        "weight",
        "info",
        "sign",
      ]) {
        const rel = pathFor(key, lang);
        await p.goto(new URL(rel, url).href);
        await p.locator("#offline.ready").waitFor();
        assert.equal(
          await p
            .locator("#viewNav [aria-current=page]")
            .getAttribute("data-view-link"),
          key,
        );
        assert.equal(
          await p.locator("link[rel=canonical]").getAttribute("href"),
          "https://dexfinder.letvr.com" + rel,
        );
        assert.equal(await p.locator("#language").inputValue(), lang);
        assert.equal(
          await p.locator("#heroTitle").textContent(),
          message(lang, key + "Headline"),
        );
        await p.setViewportSize({ width: 320, height: 800 });
        assert.equal(
          await p.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          ),
          0,
        );
      }
    await screenFit("sign-home");
    await change("so");
    await click("#sample");
    await seen(".library", "libmodern.so");
    assert.equal(await p.locator(".library").count(), 4);
    await p.selectOption(".fileFilters select", "arm64-v8a");
    assert.equal(await p.locator(".library").count(), 2);
    await p
      .locator("summary")
      .filter({ hasText: "libmodern.so" })
      .first()
      .click();
    await seen(".elfData", "libc.so");
    await screenFit("so");
    await change("align");
    await seen(".library", "extractNativeLibs=false");
    assert.equal(await p.locator(".library[data-status=fail]").count(), 2);
    await click(".fileFilters button");
    assert.equal(await p.locator(".library").count(), 2);
    await p
      .locator("summary")
      .filter({ hasText: "liblegacy.so" })
      .first()
      .click();
    await seen(".elfData", "0x1000");
    await screenFit("align");
    await change("weight");
    const bars = p.locator(".sizeBars .sizeBar");
    assert((await bars.count()) > 1);
    assert.match(await bars.first().innerText(), /资源/);
    await bars.filter({ hasText: "DEX" }).click();
    await seen(".fileName", "classes.dex");
    await p.selectOption(".fileFilters select", "");
    await click('[data-basis="expanded"]');
    assert.match(await bars.first().innerText(), /DEX/);
    await p.fill(".fileFilters input", "strings");
    await seen(".fileName", "strings-copy.txt");
    await p
      .locator("#toolPanel details summary")
      .filter({ hasText: "strings" })
      .first()
      .click();
    await screenFit("weight");
    if (engine === chromium) {
      const [download] = await Promise.all([
        p.waitForEvent("download"),
        click("#toolSave"),
      ]);
      const data = JSON.parse(readFileSync(await download.path()));
      assert.equal(
        data.payload.packed + data.overhead,
        readFileSync("testdata/native-demo.apk").length,
      );
      assert.equal(data.libraries.length, 4);
      assert.equal(data.status, "fail");
      assert(data.duplicates.length);
    }
    await change("so");
    assert.equal(
      await p.locator(".fileFilters select").inputValue(),
      "arm64-v8a",
    );
    await p.selectOption("#language", "ja");
    await seen("#toolPanel", message("ja", "libList"));
    await p.selectOption("#language", "zh");
    await click("#reset");
    await change("sign");
    const sampleBytes = readFileSync("testdata/demo-signed.apk");
    await p.setInputFiles("#apk", {
      name: "private-name.apk",
      mimeType: "application/vnd.android.package-archive",
      buffer: sampleBytes,
    });
    await click("#start");
    await seen("#toolPanel", "DexFinder Demo A");
    const signedFingerprint =
      "a87cde5ad36eb632338e68fc65a5f049fa8b6b2be0403b4273288f22fc4ae706";
    await p.fill(".digestControls input", signedFingerprint);
    await seen(".verdict", "一致");
    await p.selectOption(".digestControls select", "lower");
    assert.equal(
      await p.locator(".digestLine code").first().textContent(),
      signedFingerprint,
    );
    if (engine === chromium) {
      await p.evaluate(() =>
        Object.defineProperty(navigator.clipboard, "writeText", {
          value: async (s) => {
            window.copied = s;
          },
          configurable: true,
        }),
      );
      await p.locator(".digestLine button").first().click();
      assert.equal(await p.evaluate(() => window.copied), signedFingerprint);
      await p.getByText("复制 App Links 配置", { exact: true }).click();
      const config = JSON.parse(await p.evaluate(() => window.copied));
      assert.equal(config[0].target.package_name, "com.test.dexfinder");
      assert.equal(
        config[0].target.sha256_cert_fingerprints[0]
          .replaceAll(":", "")
          .toLowerCase(),
        signedFingerprint,
      );
    }
    await p.setInputFiles("#anotherApk", "testdata/v2-only.apk");
    await seen("#toolPanel", "签名证书集合相同");
    await p.setInputFiles("#anotherApk", "testdata/multi-signer.apk");
    await seen("#toolPanel", "签名证书集合不同");
    await screenFit("sign");
    await change("info");
    await seen("#toolPanel", "DexFinderTest");
    await seen("#toolPanel", "ACCESS_FINE_LOCATION");
    await screenFit("info");
    await change("hash");
    await p.locator(".digestLine").first().waitFor();
    const hashes = ["sha256", "sha1", "md5"].map((k) =>
      createHash(k).update(sampleBytes).digest("hex"),
    );
    assert.deepEqual(
      await p.locator(".digestLine code").allTextContents(),
      hashes,
    );
    await p.fill(".digestControls input", signedFingerprint);
    await seen(".verdict", "不一致");
    await p.fill(
      ".digestControls input",
      hashes[1].toUpperCase().match(/../g).join(":"),
    );
    await seen(".verdict.success", "SHA-1");
    await screenFit("hash");
    await p.selectOption("#language", "ja");
    await seen(".verdict.success", "SHA-1");
    assert.equal(new URL(p.url()).pathname, "/ja/apk-hash/");
    await change("dex");
    await seen("#toolPanel", "6,449");
    await seen("#toolPanel", "4,155");
    await seen("#toolPanel", "18,580");
    await screenFit("dex");
    await p.selectOption("#language", "en");
    await screenFit("en-dex");
    await change("align");
    await seen("#toolPanel", message("en", "noLibs"));
    await change("weight");
    await seen(".fileName", "classes.dex");
    await change("so");
    await seen("#toolPanel", message("en", "noLibs"));
    await change("dex");
    if (engine === chromium) {
      const [download] = await Promise.all([
        p.waitForEvent("download"),
        click("#toolSave"),
      ]);
      const report = JSON.parse(readFileSync(await download.path()));
      assert.equal(report.files[0].methods_with_code, 3951);
    }
    await change("find");
    await p.fill("#query", "requestLocationUpdates");
    await seen("#matches", "Results · 3");
    await change("sign");
    await seen(".verdict", "Match");
    assert.equal(
      await p.locator("#fileName").textContent(),
      "private-name.apk",
    );
    assert(
      !p.url().includes("private-name") && !p.url().includes("requestLocation"),
    );
    await p.goBack();
    assert.equal(
      await p.locator("#query").inputValue(),
      "requestLocationUpdates",
    );
    await change("sign");
    await p.selectOption("#language", "zh");
    await click("#reset");
    await p.setInputFiles("#apk", "testdata/test.apk");
    await click("#start");
    await seen("#toolPanel", "未发现支持的签名者证书");
    await click("#reset");
    await p.setInputFiles("#apk", "testdata/multi-signer.apk");
    await click("#start");
    await seen("#toolPanel", "DexFinder Demo B");
    await change("dex");
    await seen("#toolPanel", "没有可统计");
    await change("hash");
    await p.locator(".digestLine").first().waitFor();
    await click("#reset");
    await change("find");
    await p.setInputFiles("#apk", {
      name: "broken.apk",
      mimeType: "application/octet-stream",
      buffer: Buffer.from("broken"),
    });
    await click("#start");
    await seen("#notice", "分析失败");
    assert.equal(errors.length, 0);
    assert.deepEqual(
      requests.filter(
        ([method, path]) =>
          method !== "GET" ||
          (!path.startsWith(new URL(url).origin + "/") &&
            !path.startsWith("blob:")),
      ),
      [],
    );
    console.log(
      engine.name(),
      "offline import, trace, layout and network checks passed",
    );
  } catch (e) {
    console.log((await p.locator("body").innerText()).slice(-960));
    await screenshot("error");
    throw e;
  } finally {
    await browser.close();
  }
}
try {
  await check(chromium);
  if (!remote) await check(webkit);
} finally {
  srv?.close();
}
