import { writeFileSync, mkdirSync } from "node:fs";
import { languages, tags, message, toolUrl, tools } from "../../web/locale.js";
import { pathFor } from "../../web/tools.js";
import {
  guides,
  guideKeys,
  guidePath,
  guideImage,
  teasers,
} from "../../web/guides.js";
import { snippets, references, companions } from "./examples.mjs";
import zh from "./zh.mjs";
import en from "./en.mjs";
import ja from "./ja.mjs";

const copy = { zh, en, ja };
const topics = guideKeys.filter((k) => k !== "home");
const origin = "https://dexfinder.letvr.com";
const date = "2026-12-29";
const esc = (s) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const names = ["中文", "English", "日本語"];
const alternate = ["zh-Hans", "en", "ja"];
const label = (key, lang) => guides[key].title[languages.indexOf(lang)];
const titleFor = (key, lang) => copy[lang][key].title;
const symbols = { align: "16 KB", weight: "APK", dex: "64K" };
export function guideShelf(lang) {
  const i = languages.indexOf(lang);
  return `<section class="guideShelf" aria-labelledby="guideHeading">
 <h2 id="guideHeading"><a data-guide="home" href="${guidePath("home", lang)}">${label("home", lang)} ↗</a></h2>
 <div>${topics.map((k) => `<a data-guide="${k}" href="${guidePath(k, lang)}"><b>${label(k, lang)}</b><span>${teasers[k][i]}</span></a>`).join("")}</div></section>`;
}
function render(key, lang) {
  const i = languages.indexOf(lang),
    tr = (...list) => list[i],
    t = (k) => message(lang, k);
  const article = key !== "home",
    post = copy[lang][key],
    page = guidePath(key, lang),
    url = origin + page;
  const title = post.title + " · DexFinder",
    img = origin + guideImage(key, lang);
  const brand = pathFor("find", lang);
  const primary = tr("打开工具", "Open tool", "ツールを開く");
  const crumb = [
    ["DexFinder", brand],
    [label("home", lang), guidePath("home", lang)],
  ];
  if (article) crumb.push([label(key, lang), page]);
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": article ? "TechArticle" : "CollectionPage",
        name: post.title,
        headline: post.title,
        description: post.intro,
        url,
        inLanguage: tags[lang],
        image: img,
        mainEntityOfPage: url,
        ...(article
          ? {
              datePublished: date,
              dateModified: date,
              author: {
                "@type": "Organization",
                name: "DexFinder",
                url: origin,
              },
              citation: references(key).map(([url]) => url),
            }
          : {
              hasPart: topics.map((k) => ({
                "@type": "TechArticle",
                name: titleFor(k, lang),
                url: origin + guidePath(k, lang),
              })),
            }),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: crumb.map(([name, href], k) => ({
          "@type": "ListItem",
          position: k + 1,
          name,
          item: origin + href,
        })),
      },
    ],
  };
  const tool = (id, style = "") =>
    `<a class="${style}" href="${pathFor(id, lang)}" data-open="${id}">${t(id + "Tab")} →</a>`;
  const actions = article
    ? `<div class="actionsG"><a class="startG" href="${pathFor(key, lang)}" data-open="${key}">${primary} · ${t(key + "Tab")} →</a>
 <a href="${pathFor(key, lang)}?demo=method" data-sample>${tr("用示例包复现", "Run the sample", "サンプルで再現")}</a></div>`
    : "";
  const cards = (list) =>
    `<div class="cardsG">${list
      .map(
        (k) => `<section>
 <span class="topicG">${symbols[k]}</span>
 <h3><a data-guide="${k}" href="${guidePath(k, lang)}">${esc(titleFor(k, lang))} →</a></h3>
 <p>${teasers[k][i]}</p>
 ${tool(k, "smallG")}</section>`,
      )
      .join("")}</div>`;
  const figure = article
    ? `<figure class="demoG">
 <figcaption><span>DexFinderDemo.apk</span><b>${tr("对照示例", "Compare", "比較")}</b></figcaption>
 <div class="tabsG" role="group" aria-label="${tr("切换对照", "Select a case", "表示を切り替え")}">${post.cases.map(([name], i) => `<button aria-controls="case-${i}" aria-pressed="${!i}" type="button">${name}</button>`).join("")}</div>
 <div aria-live="polite">${post.cases.map(([name, a, b, note], n) => `<div class="caseG" id="case-${n}"><noscript>${name}</noscript><strong>${a}</strong><code>${b}</code><p>${note}</p></div>`).join("")}</div><a data-apk href="/sample.bin" download="app-release.apk">${tr("下载示例 APK", "Download sample APK", "サンプル APK をダウンロード")} ↓</a></figure>`
    : "";
  const toc = article
    ? `<aside class="tocG"><b>${tr("排查步骤", "On this page", "確認手順")}</b>${post.sections.map(([h], n) => `<a href="#step-${n + 1}"><span>0${n + 1}</span>${esc(h)}</a>`).join("")}<hr>${[key, ...companions[key]].map((k) => tool(k, "smallG")).join("")}</aside>`
    : "";
  const code = ({ code: k }) =>
    `<div class="snippetG"><button data-copy>${tr("复制", "Copy", "コピー")}</button><pre><code>${esc(snippets[k])}</code></pre></div>`;
  const body = article
    ? `<div class="readingG">${toc}<div>
 <article id="steps">${post.sections.map(([h, ...items], n) => `<section id="step-${n + 1}"><h2><span>0${n + 1}</span> ${esc(h)}</h2>${items.map((item) => (typeof item === "string" ? `<p>${esc(item)}</p>` : code(item))).join("")}</section>`).join("")}</article>
 <section class="tryG"><h2>${tr("用自己的发布包复查", "Check your own release", "リリース版を検証")}</h2>
 <p>${tr("文件只在当前浏览器中分析。打开工具后，同一标签页可切换八项检查。", "Files stay in this browser. Open the tool once and switch among eight checks in the same tab.", "ファイルはブラウザ内で解析されます。同じタブで 8 種類のツールを切り替えられます。")}</p>${actions}</section>
 <div class="sourcesG"><b>Android Developers</b>${references(key)
   .map(
     ([url, name]) =>
       `<a data-reference target="_blank" rel="noopener noreferrer" href="${url}">${name} ↗</a>`,
   )
   .join("")}</div>
 </div></div>
 <h2>${tr("继续阅读", "Related guides", "関連記事")}</h2>${cards(topics.filter((k) => k !== key))}`
    : cards(topics);
  const next = {
    json: tr(
      "查看导出报告的层级和字段",
      "Inspect fields in an exported report",
      "出力したレポートの構造を確認",
    ),
    diff: tr(
      "比较两个版本的统计摘要",
      "Compare summaries from two builds",
      "2 つのビルドの集計結果を比較",
    ),
    indie: tr(
      "整理发布前的设备测试清单",
      "Plan device tests before release",
      "公開前の端末テストを計画",
    ),
  };
  return `<!doctype html><html lang="${tags[lang]}"><head>
 <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>${esc(title)}</title><meta name="description" content="${esc(post.intro)}">
 <link rel="canonical" href="${url}">
 ${languages.map((l, n) => `<link rel="alternate" hreflang="${alternate[n]}" href="${origin + guidePath(key, l)}">`).join("\n")}
 <link rel="alternate" hreflang="x-default" href="${origin + guidePath(key, "en")}">
 <meta property="og:site_name" content="DexFinder"><meta property="og:type" content="${article ? "article" : "website"}">
 <meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(post.intro)}">
 <meta property="og:url" content="${url}"><meta property="og:image" content="${img}"><meta name="twitter:card" content="summary_large_image">
 <link rel="icon" href="/mark.svg"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/guide.css">
 <script type="application/ld+json">${JSON.stringify(schema).replaceAll("<", "\\u003c")}</script>
 <script defer src="/letvr.js"></script><script type="module" src="/guide.js"></script></head>
 <body class="reader" data-letvr-site="dexfinder" data-locale="${lang}" data-guide-id="${key}">
 <header><nav><a class="brand" href="${brand}"><img width="32" height="32" alt="" src="/mark.svg">DexFinder</a>
 <span class="grow"></span><div class="langsG">${languages.map((l, n) => `<a hreflang="${alternate[n]}" lang="${tags[l]}" href="${guidePath(key, l)}" ${l === lang ? 'aria-current="page"' : ""}>${names[n]}</a>`).join("")}</div></nav></header>
 <main class="guidePage">
 <div class="crumbG">${crumb
   .slice(0, -1)
   .map(([name, href]) => `<a href="${href}">${name}</a><span>/</span>`)
   .join("")}<b>${label(key, lang)}</b></div>
 <div class="leadG"><div><div class="eyebrow"><i></i> ANDROID &nbsp;/&nbsp; ${article ? `GUIDE 0${topics.indexOf(key) + 1} &nbsp; · &nbsp; <time datetime="${date}">${date}</time>` : "DEXFINDER"}</div>
 <h1>${esc(post.title)}</h1><p>${esc(post.intro)}</p>${actions}</div>${figure}</div>
 ${body}
 <section class="matrixG"><h2>${t("related")}</h2><p>${t("relatedHint")}</p>
 <div>${Object.entries(next)
   .map(
     ([id, hint]) =>
       `<a data-via="${tools[id].slot}" href="${toolUrl(id, lang)}" rel="noopener noreferrer" target="_blank"><b>${t(id)} ↗</b><span>${hint}</span></a>`,
   )
   .join("")}</div></section>
 </main>
 <footer><a href="${brand}">DexFinder</a><button id="privacy">${t("privacy")}</button></footer>
 <dialog id="modal"><div class="head"><h2 id="title"></h2><button id="close">${t("close")}</button></div><div id="content"></div></dialog>
 </body></html>`;
}
export function guidePages(dir) {
  for (const key of guideKeys)
    for (const lang of languages) {
      const path = dir + guidePath(key, lang);
      mkdirSync(path, { recursive: true });
      writeFileSync(path + "index.html", render(key, lang));
    }
}
