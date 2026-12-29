import { guides, teasers, guideImage, guideKeys } from "../web/guides.js";
import { views, preview } from "../web/tools.js";
// Render the site's own wordmark and vector artwork into social previews.
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { languages, message, tags } from "../web/locale.js";
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  const svg = (name) =>
    "data:image/svg+xml;base64," +
    readFileSync("web/" + name + ".svg").toString("base64");
  const articles = process.argv.includes("--guides");
  for (const key of articles ? guideKeys : Object.keys(views))
    for (const lang of languages) {
      const t = (k) => message(lang, k);
      if (!articles && process.argv.includes("--layout") && !views[key].layout)
        continue;
      if (key === "find" && process.argv.includes("--tools")) continue;
      const i = languages.indexOf(lang);
      const title = articles
        ? guides[key].title[i]
        : key === "find"
          ? t("lead") + "<em>" + t("accent") + "</em>" + t("tail")
          : t(key + "Headline");
      const caption = articles
        ? teasers[key]?.[i] || "16 KB  /  APK  /  DEX 64K"
        : t(key === "find" ? "promise" : key + "Preview");
      await p.setContent(`<!doctype html><html lang="${tags[lang]}"><style>
 *{box-sizing:border-box}
 body{font-family:-apple-system,"PingFang SC",sans-serif;color:#112d33;margin:0;padding:65px 70px;background:radial-gradient(ellipse at 84% 60%,#c6ffeb,transparent 46%),#f5faf9}
 header{display:flex;gap:16px;align-items:center;font-size:39px;font-weight:750;letter-spacing:-1.6px}
 aside{position:absolute;top:0;right:0;width:530px;height:630px;display:flex;align-items:center;background:radial-gradient(#37786438 1px,transparent 1px) 0 0/15px 15px;mask-image:radial-gradient(ellipse,black 56%,transparent 80%)}
 aside img{width:530px}
 h1{font-size:60px;line-height:1.16;letter-spacing:-2px;margin:74px 0 25px;max-width:610px}
 html:lang(ja) h1{font-size:55px}
 em{font-style:normal;color:#007964}p{font-size:28px;color:#415f61;max-width:615px;line-height:1.5;margin:0}
 footer{position:absolute;bottom:55px;font:600 25px ui-monospace,monospace;color:#007964}
 </style><header><img width="59" src="${svg("mark")}">DexFinder${articles ? " &nbsp; / &nbsp; Guides" : ""}</header><h1>${title}</h1><p>${caption}</p><aside><img src="${svg("stack")}"></aside><footer>dexfinder.letvr.com</footer></html>`);
      await p.screenshot({
        path: "web" + (articles ? guideImage : preview)(key, lang),
      });
    }
} finally {
  await browser.close();
}
