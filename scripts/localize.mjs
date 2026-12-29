import { guidePages, guideShelf } from "./guides/render.mjs";
import { guideKeys, guidePath } from "../web/guides.js";
import { views, pathFor, preview } from "../web/tools.js";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import {
  examples,
  languages,
  tags,
  message,
  groups,
  tools,
  toolUrl,
} from "../web/locale.js";
const origin = "https://dexfinder.letvr.com";
const esc = (x) =>
  x
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export function pages(dir) {
  guidePages(dir);
  const template = readFileSync("web/index.html", "utf8");
  const icon = (_, id) =>
    readFileSync(
      "node_modules/lucide-static/icons/" + id + ".svg",
      "utf8",
    ).replace("<svg", '<svg aria-hidden="true"');
  for (const [view, config] of Object.entries(views))
    for (const lang of languages) {
      const t = (k) => message(lang, k);
      const path = pathFor(view, lang);
      const url = origin + path;
      const finder = view === "find";
      const title = t(finder ? "title" : view + "Title"),
        description = t(finder ? "description" : view + "Intro");
      const navLink = (key) =>
        '<a data-view-link="' +
        key +
        '" href="' +
        pathFor(key, lang) +
        '"' +
        (key === view ? ' aria-current="page"' : "") +
        ">@icon(" +
        views[key].icon +
        ") @t(" +
        key +
        "Tab)</a>";
      const navLinks = Object.keys(views).map(navLink).join("");

      const link = (id, slot = tools[id].slot, compact = false) => {
        const { icon } = tools[id];
        const tracking = slot
          ? 'data-via="' + slot + '"'
          : 'data-dest="' + id + '"';
        const body =
          icon && !compact
            ? `<span class="toolIcon">@icon(${icon})</span><div><b>@t(${id})</b><small>@t(${id}D)</small></div>`
            : `@t(${id})`;
        return `<a data-tool="${id}" ${tracking} href="${esc(toolUrl(id, lang))}" target="_blank" rel="noopener noreferrer">${body} @icon(arrow-up-right)</a>`;
      };
      const links = (items) => items.map((id) => link(id)).join("");
      const map = {
        view,
        preview: preview(view, lang),
        navLinks,
        guideShelf: guideShelf(lang),
        suffix: config.slug ? config.slug + "/" : "",
        defaultUrl: finder ? origin + "/" : origin + pathFor(view, "en"),
        title: esc(title),
        description: esc(description),
        hero: finder
          ? "@t(lead)<em>@t(accent)</em>@t(tail)"
          : esc(t(view + "Headline")),
        summary: esc(t(finder ? "intro" : view + "Intro")),
        tip: finder ? "" : esc(t(view + "Tip")),
        learnLink: finder ? "#examples" : "#toolLearn",
        learnLabel: t(finder ? "examples" : "detailsGuide"),
        question1: finder ? "" : esc(t(view + "Q")),
        question2: finder ? "" : esc(t(view + "Q2")),
        answer1: finder ? "" : esc(t(view + "A")),
        answer2: finder ? "" : esc(t(view + "A2")),
        tag: tags[lang],
        locale: lang,
        url,
        options: languages
          .map(
            (key, i) =>
              '<option value="' +
              key +
              '"' +
              (key === lang ? " selected" : "") +
              ">" +
              ["中文", "English", "日本語"][i] +
              "</option>",
          )
          .join(""),
        scopes: [
          "all",
          "method",
          "field",
          "string",
          "table",
          "caller",
          "hidden",
        ]
          .map(
            (k) =>
              '<option data-i="' +
              k +
              '" value="' +
              k +
              '">' +
              t(k) +
              "</option>",
          )
          .join(""),
        examples: examples
          .map(
            ([id, scope, q]) =>
              "<article><div><small>@t(" +
              scope +
              ")</small><h3>@t(" +
              id +
              'Q)</h3></div><code dir="ltr">' +
              esc(q) +
              "</code><p>@t(" +
              id +
              'D)</p><button data-demo="' +
              id +
              '">@t(runDemo) @icon(arrow-right)</button></article>',
          )
          .join(""),
        guide: [1, 2, 3, 4, 5]
          .map(
            (n) =>
              "<details><summary>0" +
              n +
              "　@t(step" +
              n +
              ")</summary><p>@t(guide" +
              n +
              ")</p></details>",
          )
          .join(""),
        android: links(groups.android),
        related: links(groups.main),
        extra: links(groups.extra),
        sisters: links(groups.sites),
        formatReport: link("json", "dex_export", true),
        compareReport: link("diff", "dex_compare", true),
        schema: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: title,
          applicationCategory: "DeveloperApplication",
          operatingSystem: "Any",
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          url,
          description,
          inLanguage: tags[lang],
        }),
      };
      const html = template
        .replace(/\{\{(\w+)\}\}/g, (_, key) => map[key] ?? esc(t(key)))
        .replace(
          /@t\((\w+)\)/g,
          (_, key) => '<span data-i="' + key + '">' + esc(t(key)) + "</span>",
        )
        .replace(/@icon\(([\w-]+)\)/g, icon);
      mkdirSync(dir + path, { recursive: true });
      writeFileSync(dir + path + "index.html", html);
      if (!finder) continue;
      const manifest = JSON.parse(readFileSync("web/site.webmanifest", "utf8"));
      Object.assign(manifest, {
        name: t("title"),
        lang: tags[lang],
        start_url: "/" + lang + "/",
        scope: "/",
        id: "/",
      });
      manifest.icons[0].src = "/mark.svg";
      writeFileSync(
        dir + "/" + lang + "/site.webmanifest",
        JSON.stringify(manifest),
      );
      if (lang === "en") writeFileSync(dir + "/index.html", html);
    }
  writeFileSync(
    dir + "/robots.txt",
    "User-agent: *\nAllow: /\nSitemap: " + origin + "/sitemap.xml\n",
  );
  writeFileSync(
    dir + "/sitemap.xml",
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      languages
        .flatMap((l) =>
          [
            ...Object.keys(views).map((k) => pathFor(k, l)),
            ...guideKeys.map((k) => guidePath(k, l)),
          ].map((path) => "<url><loc>" + origin + path + "</loc></url>"),
        )
        .join("") +
      "</urlset>",
  );
}
