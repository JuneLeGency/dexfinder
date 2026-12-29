import { views } from "./tools.js";
import { renderLayout } from "./layout-report.js";
import { action, interact } from "./usage.js";
const algos = [
  ["sha256", "SHA-256"],
  ["sha1", "SHA-1"],
  ["md5", "MD5"],
];
function node(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}
function button(label, fn) {
  const n = node("button", "reportAction", label);
  n.onclick = fn;
  return n;
}
export function formatDigest(value, style) {
  if (style === "colon") return value.toUpperCase().match(/../g).join(":");
  return style === "upper" ? value.toUpperCase() : value.toLowerCase();
}
export function matchDigest(input, values) {
  const cleaned = input.replace(/[\s:]/g, "").toLowerCase();
  const algo = { 32: "md5", 40: "sha1", 64: "sha256" }[cleaned.length];
  if (!algo || !/^[0-9a-f]+$/.test(cleaned)) return null;
  return { algo, signer: values.findIndex((d) => d[algo] === cleaned) };
}

export function renderReport(context) {
  const {
    view,
    t,
    fmt,
    file,
    meta,
    stats,
    distribution,
    digests,
    notify,
    move,
    goSearch,
    state,
    lang,
    save,
  } = context;
  const panel = document.getElementById("toolPanel");
  panel.replaceChildren();
  const block = (title, hint) => {
    const section = node("section", "reportBlock panel");
    section.append(node("h3", null, title));
    if (hint) section.append(node("p", "reportHint", hint));
    panel.append(section);
    return section;
  };
  const note = (txt, warning = false) =>
    panel.append(node("p", warning ? "reportWarning" : "reportHint", txt));
  const copy = async (text, feature) => {
    try {
      await navigator.clipboard.writeText(text);
      action(feature, true);
      notify(t("copied"));
    } catch {
      action(feature, false);
      notify(t("manual"));
    }
  };
  const list = (section, items) => {
    const dl = node("dl", "reportList");
    for (const [label, value, canCopy] of items) {
      const row = node("div");
      row.append(node("dt", null, label));
      const dd = node("dd"),
        code = node("code", null, value ?? t("unavailable"));
      if (!value) code.className = "dim";
      dd.append(code);
      if (canCopy && value)
        dd.append(button(t("copyValue"), () => copy(value, "copy_info")));
      row.append(dd);
      dl.append(row);
    }
    section.append(dl);
  };
  const next = (key) => button(t(key + "Tab") + " →", () => move(key));
  const m = meta?.manifest;
  let report;
  if (view === "info") {
    if (!m) note(t("noManifest"), true);
    const info = block(m?.label || t("infoTab"));
    if (meta.icon) {
      const icon = node("img", "apkIcon");
      icon.alt = "";
      icon.width = 60;
      icon.height = 60;
      icon.src = meta.icon;
      icon.onerror = () => icon.remove();
      info.prepend(icon);
    }
    const abi = Object.entries(meta.abis)
      .map(([name, n]) => name + " × " + fmt(n))
      .join(" · ");
    list(info, [
      [t("package"), m?.package, true],
      ["versionName", m?.version, true],
      ["versionCode", m?.versionCode, true],
      ...(m?.split ? [[t("splitName"), m.split]] : []),
      ["minSdk", m?.min],
      ["targetSdk", m?.target],
      ["compileSdk", m?.compile],
      [t("activity"), m?.activities?.join("\n") || t("none"), true],
      [t("fileSize"), fmt(file.size) + " B"],
      [t("countDex"), fmt(meta.dex)],
      [t("abi"), abi || t("noAbi")],
      ["debuggable", m?.debuggable],
      ["allowBackup", m?.allowBackup],
      ["icon", m?.icon],
    ]);
    if (meta.embedded) note(t("embedded", meta.embedded));
    if (m) {
      const comp = block(t("componentList"));
      const badges = node("div", "parts");
      for (const [k, v] of Object.entries(m.components))
        badges.append(node("code", null, k + " · " + fmt(v)));
      comp.append(badges);
      const permissions = block(
        t("permission") + " · " + fmt(m.permissions.length),
      );
      if (m.permissions.length)
        permissions.append(
          button(t("copyAll"), () =>
            copy(m.permissions.join("\n"), "copy_info"),
          ),
        );
      for (const perm of m.permissions)
        permissions.append(node("code", "permission", perm));
      if (!m.permissions.length) permissions.append(node("p", null, t("none")));
    }
    report = { ...meta, icon: undefined, signing: undefined, size: file.size };
  }
  if (view === "hash" || view === "sign") {
    const sign = view === "sign";
    const signers = meta?.signing?.signers || [];
    const values = sign ? signers.map((s) => s.fingerprints) : [digests];
    const style = state.styles[view];
    if (sign) {
      if (meta.signing.unreadable.length)
        note(t("partial") + " · " + meta.signing.unreadable.join(", "), true);
      if (!signers.length && !meta.signing.unreadable.length)
        note(t("unsigned"), true);
      if (signers.length) note(t("unverified"), true);
    }
    if (values.length) {
      const form = block(t(sign ? "certBytes" : "fileBytes"));
      const controls = node("div", "digestControls");
      const select = node("select");
      select.setAttribute("aria-label", t("digestStyle"));
      for (const v of ["lower", "upper", "colon"])
        select.add(new Option(t(v), v, false, style === v));
      select.onchange = () => {
        state.styles[view] = select.value;
        renderReport(context);
      };
      const input = node("input");
      input.type = "text";
      input.autocomplete = "off";
      input.spellcheck = false;
      input.maxLength = 256;
      input.placeholder = t("expected");
      input.setAttribute("aria-label", t("matchTitle"));
      input.value = state.expected[view];
      const verdict = node("output", "verdict");
      verdict.setAttribute("aria-live", "polite");
      const check = () => {
        state.expected[view] = input.value;
        const result = matchDigest(input.value, values);
        verdict.className =
          "verdict " +
          (!input.value ? "" : result?.signer >= 0 ? "success" : "invalid");
        verdict.textContent = !input.value
          ? ""
          : !result
            ? t("invalidDigest")
            : algos.find(([a]) => a === result.algo)[1] +
              " · " +
              t(result.signer >= 0 ? "match" : "mismatch") +
              (values.length > 1 && result.signer >= 0
                ? " · #" + (result.signer + 1)
                : "");
      };
      input.oninput = check;
      input.onchange = () => {
        if (matchDigest(input.value, values))
          interact(sign ? "compare_cert" : "compare_hash");
      };
      check();
      controls.append(node("b", null, t("matchTitle")), input, select);
      form.append(controls, verdict);
      if (sign) {
        const fileInput = node("input");
        fileInput.id = "anotherApk";
        fileInput.type = "file";
        fileInput.accept = ".apk";
        fileInput.hidden = true;
        const compare = button(t("compareCert"), () => fileInput.click());
        fileInput.onchange = () => {
          if (fileInput.files[0]) context.compareCert(fileInput.files[0]);
          fileInput.value = "";
        };
        form.append(fileInput, compare, node("small", null, t("compareHint")));
        if (state.comparison) {
          const { name, key } = state.comparison;
          form.append(node("p", "reportHint", name + " · " + t(key)));
        }
      }
      for (const [i, d] of values.entries()) {
        const cert = signers[i];
        const section = sign
          ? block(
              t("signer") + " #" + (i + 1) + "  ·  " + cert.schemes.join(" / "),
            )
          : form;
        if (sign && m?.package)
          list(section, [[t("package"), m.package, true]]);
        for (const [key, label] of algos) {
          const row = node("div", "digestLine");
          const val = formatDigest(d[key], style);
          row.append(
            node("b", null, label),
            node("code", null, val),
            button(t("copyValue"), () =>
              copy(val, sign ? "copy_cert" : "copy_hash"),
            ),
          );
          if (sign && m?.package)
            row.append(
              button(t("copyPair"), () =>
                copy(m.package + "\n" + val, "copy_cert"),
              ),
            );
          section.append(row);
        }
        const lines = algos
          .map(([key, label]) => label + "  " + formatDigest(d[key], style))
          .join("\n");
        section.append(
          button(t("copyAll"), () =>
            copy(lines, sign ? "copy_cert" : "copy_hash"),
          ),
        );
        if (sign) {
          list(section, [
            [t("subject"), cert.subject],
            [t("issuer"), cert.issuer],
            [t("serial"), cert.serial],
            [t("validity"), cert.from + " → " + cert.until],
          ]);
          if (m?.package) {
            const config = [
              {
                relation: ["delegate_permission/common.handle_all_urls"],
                target: {
                  namespace: "android_app",
                  package_name: m.package,
                  sha256_cert_fingerprints: [formatDigest(d.sha256, "colon")],
                },
              },
            ];
            section.append(
              button(t("appLinks"), () =>
                copy(JSON.stringify(config, null, 2), "copy_assetlinks"),
              ),
              node("small", null, t("linkCaution")),
            );
          }
        }
      }
    }
    if (!sign) {
      note(t("hashA2"));
      const a = node("a", "hashLink", t("hashLink") + " ↗");
      a.href =
        "https://letvr.com/" + (lang === "zh" ? "zh/" : "") + "hash-generator/";
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.dataset.via = "dex_hash";
      panel.append(a);
      window.LetVR?.scan();
    }
    report = sign
      ? { package: m?.package ?? null, ...meta.signing }
      : { size: file.size, ...digests };
  }
  if (view === "dex") {
    const root = stats.files.filter((f) => !f.embedded);
    const sum = (k) => root.reduce((a, b) => a + b[k], 0);
    if (root.length) {
      const peak = root.reduce((a, b) =>
        a.method_ids >= b.method_ids ? a : b,
      );
      const cards = node("div", "dexTotals");
      for (const [name, value] of [
        [t("countDex"), root.length],
        [t("classes"), sum("classes")],
        [t("idTotal"), sum("method_ids")],
        [t("defined"), sum("defined_methods")],
        [t("coded"), sum("methods_with_code")],
        [t("calls"), sum("invoke_sites")],
      ]) {
        const c = node("div", "panel");
        c.append(node("small", null, name), node("strong", null, fmt(value)));
        cards.append(c);
      }
      panel.append(cards);
      const percent = (n) => ((100 * n) / 65536).toFixed(2) + "%";
      const section = block(
        t("peak") + " · " + peak.name + " · " + percent(peak.method_ids),
        t("dexA2"),
      );
      for (const f of root) {
        const line = node("div", "dexFile");
        const top = node("div", "dexHeading");
        top.append(
          node("b", null, f.name + " · DEX " + f.version),
          node(
            "code",
            null,
            fmt(f.method_ids) + " / 65,536 · " + percent(f.method_ids),
          ),
        );
        const meter = node(
          "progress",
          f.method_ids >= 65536 ? "full" : f.method_ids >= 58983 ? "near" : "",
        );
        meter.max = 65536;
        meter.value = f.method_ids;
        meter.setAttribute("aria-label", f.name + " method IDs");
        const detail = node("div", "parts");
        for (const [label, value] of [
          [t("free"), Math.max(0, 65536 - f.method_ids)],
          [t("classes"), f.classes],
          [t("defined"), f.defined_methods],
          [t("coded"), f.methods_with_code],
          ["Field IDs", f.field_ids],
          [t("calls"), f.invoke_sites],
          ["B", f.bytes],
        ])
          detail.append(node("code", null, label + " · " + fmt(value)));
        line.append(top, meter, detail);
        section.append(line);
      }
      const rank = block(t("defined"), t("dexA"));
      const selector = node("div", "rankTabs");
      for (const [key, label] of [
        ["packages", "packageTop"],
        ["classes", "classTop"],
      ]) {
        const tab = button(t(label), () => {
          state.rank = key;
          renderReport(context);
        });
        tab.setAttribute("aria-pressed", state.rank === key);
        selector.append(tab);
      }
      rank.append(selector);
      for (const [name, count] of distribution[state.rank]) {
        const row = node("div", "rankRow");
        row.append(
          node("code", null, name || t("defaultPkg")),
          node("b", null, fmt(count)),
        );
        if (name)
          row.append(button(t("findCalls") + " →", () => goSearch(name)));
        rank.append(row);
      }
    } else note(t("noDex"), true);
    if (root.length !== stats.files.length)
      note(t("embedded", stats.files.length - root.length));
    report = { files: stats.files, distribution };
  }
  if (views[view].layout)
    report = renderLayout({ ...context, node, button, block, next });
  const more = node("div", "relatedViews");
  for (const key of Object.keys(views))
    if (view !== key) more.append(next(key));
  panel.append(more);
  save(report);
}
