import { views, pathFor, viewFromPath, preview } from "./tools.js";
import { renderReport } from "./reports.js";
import { languages, tags, message, examples, toolUrl } from "./locale.js";
import {
  initUsage,
  preferences,
  privacy,
  erase,
  interact,
  action,
  outbound,
  start as measure,
} from "./usage.js";
const params = new URLSearchParams(location.search);
const known = (l) => (languages.includes(l) ? l : null);
function preferred() {
  try {
    return known(localStorage.getItem("dexfinder-language"));
  } catch {
    return null;
  }
}
let lang =
  known(params.get("lang")) ||
  known(location.pathname.split("/")[1]) ||
  preferred() ||
  known(navigator.language.split("-")[0]) ||
  "en";
const t = (key, ...vals) => message(lang, key, ...vals);
let view = viewFromPath(location.pathname);
let session = false,
  layout = null,
  meta = null,
  distribution = null,
  digests = null,
  hashWorker = null,
  report = null;
const pending = new Set(),
  problems = new Map(),
  done = new Map(),
  used = new Set();
let reportState = freshState();
function freshState() {
  return {
    rank: "packages",
    expected: { sign: "", hash: "" },
    styles: { sign: "colon", hash: "lower" },
  };
}
let cache = "caching",
  isDemo = false,
  example = null,
  elapsed = 0,
  lastPage = null;
let loadDone, searchDone, traceDone, cliDone, pairWorker, pairDone;
const $ = (id) => document.getElementById(id);
const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
const fmt = (n) => n.toLocaleString(tags[lang]);
const size = (file) => (file.size / 1048576).toFixed(2) + " MiB";
let timer,
  worker,
  vm,
  timeout,
  stats,
  files = {},
  selected,
  tree,
  raw = false,
  offset = 0,
  started = 0,
  seq = 0,
  loading = false;
const split = document.querySelector(".split");
function notice(text) {
  clearTimeout(timer);
  $("notice").hidden = false;
  $("notice").textContent = text;
  timer = setTimeout(() => ($("notice").hidden = true), 5000);
}
function modal(title, ...nodes) {
  $("title").textContent = title;
  $("content").replaceChildren(...nodes);
  if (!$("modal").open) $("modal").showModal();
}
function stopVm() {
  cliDone?.("cancel");
  cliDone = null;
  vm?.terminate();
  vm = null;
  clearTimeout(timeout);
}
$("close").onclick = () => $("modal").close();
$("modal").onclose = () => {
  if (!$("modal").open) stopVm();
};
$("help").onclick = () => {
  interact("guide");
  const prepare = el("button", undefined, "primary");
  prepare.id = "cacheCli";
  prepare.onclick = () => {
    const sw = navigator.serviceWorker?.controller;
    if (!sw) return;
    cacheStatus("pending");
    sw.postMessage("prepare-cli");
  };
  modal(
    t("help"),
    ...[1, 2, 3, 4, 5].flatMap((n) => [
      el("b", t("step" + n)),
      el("p", t("guide" + n)),
    ]),
    prepare,
  );
  cacheStatus(cache);
};
$("licenses").onclick = () => {
  const links = [
    ["DexFinder · Apache 2.0", "/license.txt"],
    [
      "GitHub · JuneLeGency/dexfinder",
      "https://github.com/JuneLeGency/dexfinder",
    ],
    ["Lucide · ISC", "/icons.txt"],
    ["unkernel SDK · MIT", "/vm/LICENSE-MIT.txt"],
    ["unkernel · GPL 2.0", "/vm/LICENSE.txt"],
    ["unkernel " + t("components"), "/vm/THIRD-PARTY.md.txt"],
    [
      "unkernel " + t("source") + " · 8c60aa6",
      "https://github.com/pithings/unkernel/tree/8c60aa6",
    ],
  ];
  modal(
    t("license"),
    ...links.map(([label, url]) => {
      const a = el("a", label);
      a.href = url;
      a.target = "_blank";
      a.rel = "noreferrer";
      return a;
    }),
  );
};
$("theme").onclick = () => document.documentElement.classList.toggle("dark");
function cacheStatus(key) {
  cache = key;
  $("offline").textContent = t(key);
  $("offline").classList.toggle(
    "ready",
    ["core", "pending", "ready"].includes(key),
  );
  $("offline").dataset.state = key;
  const control = $("cacheCli");
  if (control) {
    control.hidden = !(
      navigator.serviceWorker?.controller &&
      typeof WebAssembly.Suspending === "function"
    );
    control.disabled = key === "ready" || key === "pending";
    control.textContent = t(
      key === "ready" ? "cliSaved" : key === "pending" ? "pending" : "cliSave",
    );
  }
}
if ("serviceWorker" in navigator) {
  const check = () =>
    navigator.serviceWorker.controller?.postMessage("check-cli");
  navigator.serviceWorker.addEventListener("controllerchange", check);
  navigator.serviceWorker.addEventListener("message", (e) => {
    if (!e.source || e.source !== navigator.serviceWorker.controller) return;
    const state = e.data?.cli;
    if (["ready", "core", "pending"].includes(state)) cacheStatus(state);
    if (state === "failed") {
      cacheStatus("core");
      if ($("modal").open && $("cacheCli"))
        $("cacheCli").before(el("p", t("cliError")));
    }
  });
  navigator.serviceWorker
    .register("/sw.js")
    .then((reg) => {
      reg.installing?.addEventListener("statechange", (e) => {
        if (e.target.state === "redundant" && !reg.active)
          cacheStatus("uncached");
      });
      return navigator.serviceWorker.ready;
    })
    .then(() => {
      cacheStatus("core");
      check();
    })
    .catch(() => cacheStatus("uncached"));
} else cacheStatus("local");
for (const kind of ["apk", "mapping", "flags"]) {
  $(kind + "Btn").onclick = () => $(kind).click();
  $(kind).onchange = (e) => {
    accept(e.target.files, kind);
    e.target.value = "";
  };
}
function displayFiles() {
  for (const [kind, key] of [
    ["apk", "drop"],
    ["mapping", "mapHint"],
    ["flags", "flagHint"],
  ]) {
    const file = files[kind],
      id = kind + "Name";
    $(id).textContent = file?.name || t(key);
    $(id).title = file?.name || "";
    if (kind !== "apk")
      $("remove" + (kind === "mapping" ? "Mapping" : "Flags")).hidden = !file;
  }
  $("apkHint").textContent = files.apk ? size(files.apk) : t("dropHint");
  $("chooseText").textContent = t(files.apk ? "change" : "choose");
}
function accept(list, source) {
  if (loading) return;
  for (const file of list) {
    const kind = /\.(txt|map)$/i.test(file.name)
      ? "mapping"
      : /\.csv$/i.test(file.name)
        ? "flags"
        : /\.(dex|apk|aar|zip|jar)$/i.test(file.name)
          ? "apk"
          : null;
    if (!kind || (source !== "apk" && source !== kind)) {
      notice(t("invalid"));
      continue;
    }
    if (!file.size || file.size > (kind === "apk" ? 512 : 128) * 1048576) {
      notice(t("size"));
      continue;
    }
    files[kind] = file;
    if (kind !== "apk") interact(kind);
  }
  displayFiles();
}
$("removeMapping").onclick = () => {
  delete files.mapping;
  displayFiles();
};
$("removeFlags").onclick = () => {
  delete files.flags;
  displayFiles();
};
document.ondragover = (e) => {
  e.preventDefault();
  if (!$("home").hidden) document.body.classList.add("drag");
};
document.ondragleave = () => document.body.classList.remove("drag");
document.ondrop = (e) => {
  e.preventDefault();
  document.body.classList.remove("drag");
  if (!$("home").hidden) accept(e.dataTransfer.files, "apk");
};
function busy(state) {
  loading = state;
  for (const btn of document.querySelectorAll(
    ".intake button,#sample,[data-demo]",
  ))
    btn.disabled = state && btn.id !== "cancel";
  $("cancel").hidden = !state;
  $("startText").textContent = t(state ? "busy" : "start");
}
function reset(clear = true) {
  session = false;
  layout = meta = distribution = digests = report = null;
  for (const end of done.values()) end("cancel");
  done.clear();
  used.clear();
  problems.clear();
  pending.clear();
  hashWorker?.terminate();
  hashWorker = null;
  pairWorker?.terminate();
  pairDone?.("cancel");
  pairWorker = pairDone = null;
  reportState = freshState();
  $("toolPanel").replaceChildren();
  $("work").classList.remove("indexReady");
  $("viewNav").removeAttribute("data-loaded");
  $("toolSave").hidden = true;

  for (const end of [loadDone, searchDone, traceDone]) end?.("cancel");
  loadDone = searchDone = traceDone = null;
  if (isDemo) {
    files = {};
    isDemo = false;
    setDemoUrl(null);
  }
  lastPage = example = null;
  $("demoBar").hidden = true;
  hideExportTools();
  $("notice").hidden = true;
  $("exampleNote").hidden = true;
  worker?.terminate();
  worker = null;
  stopVm();
  seq++;
  clearTimeout(searchTimer);
  busy(false);
  if (clear) files = {};
  selected = tree = stats = null;
  $("rows").replaceChildren();
  $("tree").replaceChildren();
  $("content").replaceChildren();
  $("export").disabled = false;
  $("fileName").textContent = $("metadata").textContent = "";
  $("metrics").replaceChildren();
  $("scope").value = "all";
  $("query").value = "";
  $("work").hidden = true;
  $("home").hidden = false;
  displayFiles();
  scrollTo(0, 0);
}
$("reset").onclick = () => reset();
$("cancel").onclick = () => reset(false);
function setDemoUrl(id) {
  const u = new URL(location.href);
  u.hash = "";
  if (id) u.searchParams.set("demo", id);
  else u.searchParams.delete("demo");
  history.replaceState(null, "", u);
}
function setExample(item) {
  example = item;
  $("scope").value = item[1];
  $("query").value = item[2];
  exampleHint();
}
function exampleHint() {
  $("exampleNote").hidden = !example;
  if (example) $("exampleNote").textContent = t(example[0] + "D");
}
function chooseExample(item) {
  setExample(item);
  if (isDemo) setDemoUrl(item[0]);
  interact("demo_" + item[0]);
  search(0, true);
}
async function demo(item, automatic = false) {
  if (loading) return;
  const token = ++seq;
  busy(true);
  loadDone = automatic ? null : measure("sample");
  try {
    const get = async (path, name) => {
      const r = await fetch(path);
      if (!r.ok) throw Error();
      return new File([await r.blob()], name);
    };
    const [apk, mapping] = await Promise.all([
      get("/sample.bin", "DexFinderDemo.apk"),
      get("/sample.txt", "mapping.txt"),
    ]);
    if (token !== seq) return;
    isDemo = true;
    files = { apk, mapping };
    displayFiles();
    setExample(item);
    setDemoUrl(item[0]);
    analyze();
  } catch {
    if (token === seq) {
      loadDone?.("error");
      reset(false);
      notice(t("missing"));
    }
  }
}
$("sample").onclick = () => {
  interact("demo_method");
  demo(examples[0]);
};
for (const btn of document.querySelectorAll("[data-demo]"))
  btn.onclick = () => {
    const item = examples.find((x) => x[0] === btn.dataset.demo);
    interact("demo_" + item[0]);
    move("find");
    demo(item);
  };
$("pick").onclick = () => {
  interact("examples");
  modal(
    t("examples"),
    ...examples.map((item) => {
      const btn = el("button", undefined, "preset");
      btn.append(
        el("b", t(item[0] + "Q")),
        el("code", item[2]),
        el("small", t(item[1]) + " · " + t("useQuery") + " →"),
      );
      btn.onclick = () => {
        $("modal").close();
        chooseExample(item);
      };
      return btn;
    }),
  );
};
$("share").onclick = $("shareAgain").onclick = async () => {
  const url =
    "https://dexfinder.letvr.com/" +
    lang +
    "/" +
    (views[view].slug ? views[view].slug + "/" : "") +
    "?demo=" +
    (example?.[0] || "method") +
    "&from=share";
  try {
    await navigator.clipboard.writeText(url);
    action("share_demo", true);
    notice(t("shareOk"));
  } catch {
    action("share_demo", false);
    modal(t("share"), el("code", url));
  }
};
$("start").onclick = () => {
  if (files.apk) {
    loadDone = measure(views[view].feature);
    analyze();
  } else $("apk").click();
};
function parseError(msg) {
  if (/mapping/i.test(msg)) return "badMap";
  if (/flags/i.test(msg)) return "badFlags";
  if (/25,000/.test(msg)) return "largeExport";
  if (/limit|too many|exceed|too large/i.test(msg)) return "large";
  return "badInput";
}
function stage() {
  if (views[view].layout) return "layout";
  return view === "find" || view === "dex"
    ? "load"
    : view === "hash"
      ? "hash"
      : "inspect";
}
function finishStage(op, outcome = "ok") {
  pending.delete(op);
  done.get(op)?.(outcome);
  done.delete(op);
  if (stage() === op) showView();
}
function toolError(op, key) {
  problems.set(op, key);
  finishStage(op, "error");
  if (stage() === op) notice(t("failed") + " · " + t(key));
}
function startHash() {
  const w = (hashWorker = new Worker("/digest.js", { type: "module" }));
  const finish = () => {
    w.terminate();
    if (hashWorker === w) hashWorker = null;
  };
  w.onerror = () => {
    finish();
    toolError("hash", "crashed");
  };
  w.onmessage = ({ data }) => {
    if (hashWorker !== w) return;
    if (data.progress !== undefined) {
      reportState.progress = data.progress;
      if (view === "hash" && $("hashProgress"))
        $("hashProgress").value = data.progress;
      return;
    }
    finish();
    if (data.error) return toolError("hash", "crashed");
    digests = data.result;
    finishStage("hash");
  };
  w.postMessage(files.apk);
}
function stageAvailable(op) {
  if (op === "layout") return layout;
  return op === "load" ? stats : op === "inspect" ? meta : digests;
}
function compareCert(file) {
  if (!file.size || file.size > 512 * 1048576) return notice(t("size"));
  pairWorker?.terminate();
  pairDone?.("cancel");
  pairDone = measure("cert_pair");
  const w = (pairWorker = new Worker("/worker.js", { type: "module" }));
  const finish = (other) => {
    if (pairWorker !== w) return;
    const key =
      !other?.signers?.length ||
      other.unreadable.length ||
      meta.signing.unreadable.length
        ? "uncertain"
        : signatureKey(meta.signing) === signatureKey(other)
          ? "sameCert"
          : "changedCert";
    reportState.comparison = { name: file.name, key };
    w.terminate();
    pairWorker = null;
    pairDone(key === "uncertain" ? "error" : "ok");
    pairDone = null;
    if (view === "sign") showView();
  };
  const signatureKey = (s) =>
    s.signers
      .map((c) => c.fingerprints.sha256)
      .sort()
      .join(":");
  reportState.comparison = { name: file.name, key: "loadingTool" };
  showView();
  w.onerror = () => finish();
  w.onmessage = (e) => finish(e.data.result?.signing);
  w.postMessage({ op: "inspect", args: { apk: file } });
}
function showView() {
  if (!session) return;
  const panel = $("toolPanel"),
    op = stage();
  const available = stageAvailable(op);
  const finder = view === "find" && !!stats;
  $("work").classList.toggle("indexReady", finder);
  $("toolSave").hidden = view === "find" || !available;
  $("demoBar").hidden = !isDemo || !finder;
  $("fileName").textContent = files.apk.name;
  $("metadata").textContent = [
    meta?.manifest?.package || stats?.manifest?.package,
    size(files.apk),
    stats
      ? stats.files.filter((file) => !file.embedded).length + " DEX"
      : meta
        ? meta.dex + " DEX"
        : "",
    stats ? elapsed + " ms" : "",
    stats?.mapping ? t("mapped", fmt(stats.mapped)) : "",
    stats && files.flags ? t("flagged") : "",
  ]
    .filter(Boolean)
    .join("  ·  ");
  panel.hidden = finder;
  if (finder) return;
  panel.replaceChildren();
  if (!available) {
    const problem = problems.get(op);
    const box = el("div", undefined, "panel reportBlock");
    box.append(el("p", t(problem || "loadingTool")));
    if (op === "hash") {
      if (problem) {
        const retry = el("button", t("again"), "reportAction");
        retry.onclick = () => {
          problems.delete(op);
          reportState.progress = 0;
          used.delete(view);
          requestView();
        };
        box.append(retry);
      } else {
        const bar = el("progress");
        bar.id = "hashProgress";
        bar.max = 100;
        bar.value = reportState.progress || 0;
        const cancel = el("button", t("cancel"), "reportAction");
        cancel.onclick = () => {
          hashWorker?.terminate();
          hashWorker = null;
          problems.set("hash", "cancelled");
          finishStage("hash", "cancel");
        };
        box.append(bar, cancel);
      }
    }
    if (problem && op !== "hash") {
      const next = el("button", t("hashTab") + " →", "reportAction");
      next.onclick = () => move("hash");
      box.append(next);
    }
    panel.append(box);
    return;
  }
  if (
    view === "sign" &&
    !isDemo &&
    !meta.signing.unreadable.length &&
    meta.signing.signers.length
  )
    window.LetVR?.goal("inspect_cert");
  if (
    view === "align" &&
    !isDemo &&
    layout.libraries.some((l) => l.status === "pass" || l.status === "fail")
  )
    window.LetVR?.goal("inspect_16k");
  renderReport({
    layout,
    compareCert,
    view,
    t,
    fmt,
    file: files.apk,
    meta,
    stats,
    distribution,
    digests,
    notify: notice,
    move,
    state: reportState,
    lang,
    save: (value) => {
      report = value;
    },
    goSearch: (name) => {
      move("find");
      clearExample();
      $("scope").value = "method";
      $("query").value = name;
      search(0, true);
    },
  });
}
function requestView() {
  if (!session) return;
  const op = stage();
  if (!used.has(view)) {
    used.add(view);
    if (
      !isDemo &&
      !loadDone &&
      !pending.has(op) &&
      !stageAvailable(op) &&
      !problems.has(op)
    )
      loadDone = measure(views[view].feature);
  }
  showView();
  if (stageAvailable(op) || pending.has(op) || problems.has(op)) return;
  pending.add(op);
  if (loadDone) done.set(op, loadDone);
  loadDone = null;
  if (op === "hash") {
    startHash();
    return;
  }
  if (op === "load") started = performance.now();
  if (!worker) createWorker();
  worker.postMessage({ op, args: files });
}
function analyze() {
  session = true;
  busy(false);
  $("home").hidden = true;
  $("work").hidden = false;
  $("viewNav").dataset.loaded = "true";
  scrollTo(0, 0);
  requestView();
}
function createWorker() {
  worker = new Worker("/worker.js", { type: "module" });
  worker.onerror = () => {
    for (const op of ["inspect", "load", "layout"])
      if (pending.has(op)) toolError(op, "crashed");
    for (const end of [searchDone, traceDone]) end?.("error");
    worker.terminate();
    worker = null;
    if (stats) {
      stats = null;
      toolError("load", "crashed");
    }
  };
  worker.onmessage = ({ data: { op, seq: reply, result, error } }) => {
    if (["inspect", "load", "layout"].includes(op)) {
      if (error) {
        const key =
          op !== "load" && !/limit/.test(error)
            ? "noArchive"
            : /No classes/.test(error)
              ? "noDex"
              : parseError(error);
        toolError(op, key);
        return;
      }
      if (op === "layout") layout = result;
      else if (op === "inspect") meta = result;
      else {
        distribution = result.distribution;
        elapsed = Math.round(performance.now() - started);
        overview(result);
        if (stats.mapping && !stats.mapped) notice(t("noMap"));
        search();
      }
      finishStage(op);
      return;
    }
    if (op !== "export" && reply !== seq) return;
    if (op === "export") $("export").disabled = false;
    if (error) {
      if (op === "search") searchDone?.("error");
      if (op === "trace") traceDone?.("error");
      notice(t("failed") + " · " + t(parseError(error)));
      return;
    }
    if (op === "search") {
      searchDone?.(result.total ? "ok" : "empty");
      searchDone = null;
      lastPage = result;
      render(result);
    }
    if (op === "trace") {
      traceDone?.();
      traceDone = null;
      tree = result;
      draw();
    }
    if (op === "export") {
      download(result, "dexfinder.json");
      action("export");
    }
  };
}
function overview(info) {
  stats = info;
  $("metrics").replaceChildren();
  for (const [key, scope] of [
    ["classes", "all"],
    ["methods", "method"],
    ["fields", "field"],
    ["strings", "string"],
    ["hidden", "hidden"],
  ]) {
    const label = t(key);
    const btn = el("button", label);
    btn.append(
      el("strong", key === "hidden" && !files.flags ? "—" : fmt(stats[key])),
    );
    btn.dataset.scope = scope;
    btn.onclick = () => {
      if (key === "classes") return showManifest();
      $("scope").value = scope;
      clearExample();
      search(0, true);
    };
    $("metrics").append(btn);
  }
  activateScope();
}
function showManifest() {
  const m = stats.manifest;
  const sections = [
    el(
      "p",
      t("classes") +
        " " +
        fmt(stats.classes) +
        " · " +
        t("types") +
        " " +
        fmt(stats.types),
    ),
  ];
  if (m)
    sections.push(
      el("b", m.package),
      el(
        "p",
        t("version") +
          " " +
          (m.version ?? "—") +
          "  ·  minSdk " +
          (m.min ?? "—") +
          "  ·  targetSdk " +
          (m.target ?? "—"),
      ),
      el("b", t("activity")),
      el("p", m.activities.join("\n") || t("none")),
      el("b", t("permission")),
      el("p", m.permissions.join("\n") || t("none")),
    );
  else sections.push(el("p", t("noManifest")));
  modal(
    t("manifest"),
    ...sections,
    el("b", t("files")),
    el(
      "pre",
      stats.files
        .map(
          (f) =>
            f.name +
            "  ·  " +
            t("classes") +
            " " +
            fmt(f.classes) +
            "  ·  " +
            fmt(f.methods) +
            " method IDs",
        )
        .join("\n"),
    ),
  );
}
$("manifest").onclick = showManifest;
const criteria = () => [$("query").value.trim(), $("scope").value];
let searchTimer;
function activateScope() {
  for (const btn of $("metrics").children)
    btn.classList.toggle(
      "active",
      btn.dataset.scope !== "all" && btn.dataset.scope === $("scope").value,
    );
}
function clearExample() {
  example = null;
  exampleHint();
  if (isDemo) setDemoUrl(null);
}
function search(start = 0, user = false) {
  hideExportTools();
  searchDone?.("cancel");
  traceDone?.("cancel");
  searchDone = user ? measure("search_" + $("scope").value) : null;
  lastPage = null;

  clearTimeout(searchTimer);
  offset = start;
  selected = tree = null;
  split.classList.remove("focused");
  activateScope();
  $("prev").disabled = $("next").disabled = true;
  $("rows").replaceChildren(el("p", t("searching")));
  $("tree").replaceChildren();
  worker.postMessage({
    op: "search",
    seq: ++seq,
    args: [...criteria(), start],
  });
}
$("query").oninput = () => {
  clearTimeout(searchTimer);
  seq++;
  clearExample();
  searchTimer = setTimeout(() => search(0, true), 250);
};
$("scope").onchange = () => {
  clearExample();
  search(0, true);
};
$("prev").onclick = () => search(offset - 60);
$("next").onclick = () => search(offset + 60);
$("back").onclick = () => split.classList.remove("focused");
function render({ rows, total }, refresh = false) {
  $("matches").textContent = t("results", fmt(total));
  $("prev").disabled = offset === 0;
  $("next").disabled = offset + 60 >= total;
  $("page").textContent =
    (total ? offset / 60 + 1 : 0) + " / " + Math.ceil(total / 60);
  $("rows").replaceChildren();
  $("rows").scrollTop = 0;
  if (!rows.length) {
    $("rows").append(
      el(
        "p",
        $("scope").value === "hidden" && !files.flags
          ? t("noFlags")
          : t("empty"),
      ),
    );
    return;
  }
  rows.forEach((r) => {
    const btn = el("button", undefined, "row");
    const text = el("span"),
      [owner, member] = r.label.split("#");
    const primary =
      r.kind === "string" ? r.label : member?.split(/[(:]/)[0] || owner;
    text.append(
      el("b", primary || t("emptyString")),
      el("small", r.kind === "string" ? t("string") : owner),
    );
    if (r.kind === "method" && member?.includes("(")) {
      const args = member.slice(
        member.indexOf("(") + 1,
        member.lastIndexOf(")"),
      );
      text.append(
        el(
          "small",
          "(" +
            args
              .split(", ")
              .map((t) => t.split(".").at(-1))
              .join(", ") +
            ")",
          "signature",
        ),
      );
    }
    btn.append(
      el("span", r.kind[0].toUpperCase(), "badge " + r.kind),
      text,
      el("span", fmt(r.count)),
    );
    btn.title = r.label;
    btn.dataset.id = r.id;
    btn.onclick = () => select(r, true);
    $("rows").append(btn);
  });
  if (!refresh) select(rows[0], false);
  else
    for (const btn of $("rows").children)
      btn.classList.toggle("active", +btn.dataset.id === selected?.id);
}
function select(row, focus) {
  if ($("tree").contains(exportTools)) hideExportTools();
  traceDone?.("cancel");
  traceDone = focus ? measure("trace") : null;
  selected = row;
  tree = null;
  if (focus) split.classList.add("focused");
  for (const b of $("rows").children)
    b.classList.toggle("active", +b.dataset.id === row.id);
  $("tree").replaceChildren(el("p", t("tracing")));
  worker.postMessage({
    op: "trace",
    args: [row.id, +$("depth").value],
    seq: ++seq,
  });
}
$("depth").onchange = () => {
  if (selected) select(selected, false);
};
$("style").onclick = () => {
  raw = !raw;
  $("style").textContent = raw ? t("java") : t("dex");
  if (tree) draw();
};
function draw() {
  const root = el("div", undefined, "root");
  root.append(el("b", (raw ? tree.api : tree.label) || t("emptyString")));
  if (tree.kind !== "string")
    root.append(el("code", raw ? tree.label : tree.api));
  if (tree.flag) root.append(el("strong", t("hidden") + " · " + tree.flag));
  const copy = el("button", t("copy"));
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(tree.api);
      action("copy_signature", true);
      notice(t("copied"));
    } catch {
      action("copy_signature", false);
      notice(t("manual"));
    }
  };
  const save = el("button", t("save"));
  save.onclick = () => {
    action("save_trace");
    download(
      new Blob([JSON.stringify(tree, null, 2)], { type: "application/json" }),
      "trace.json",
    );
  };
  root.append(el("div", t("times") + " · " + fmt(tree.count)), copy, save);
  const target = $("tree");
  const keepTools = target.contains(exportTools);
  target.replaceChildren(root);
  if (keepTools) root.after(exportTools);
  target.scrollTop = 0;
  function branch(parent, node, level) {
    for (const item of node.callers || []) {
      const block = el("details"),
        title = el("summary", raw ? item.api : item.label);
      title.append(
        el(
          "small",
          item.dex +
            "  ·  " +
            t("times") +
            " " +
            item.occurrences +
            "  ·  +0x" +
            item.pc.toString(16) +
            (item.cycle
              ? "  ·  " + t("cycle")
              : !item.callers && item.count
                ? "  ·  " + t("limit")
                : ""),
        ),
      );
      block.open = level < 2;
      block.append(title);
      branch(block, item, level + 1);
      parent.append(block);
    }
    if (node.truncated) parent.append(el("p", t("truncated")));
  }
  branch(target, tree, 1);
  if (!tree.count) target.append(el("p", t("unused")));
}
const exportTools = $("exportTools");
const toolbar = document.querySelector("#work .toolbar");
function hideExportTools() {
  exportTools.hidden = true;
  toolbar.after(exportTools);
}
function showExportTools(trace) {
  const anchor = trace ? document.querySelector("#tree .root") : toolbar;
  if (!anchor) return;
  anchor.after(exportTools);
  exportTools.hidden = false;
  window.LetVR?.scan();
}
$("dismissTools").onclick = hideExportTools;
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("modal").open) hideExportTools();
});
function download(blob, name) {
  const link = el("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  showExportTools(name === "trace.json");
}
$("export").onclick = () => {
  $("export").disabled = true;
  worker.postMessage({ op: "export", args: criteria(), seq });
};
$("compare").onclick = () => $("previous").click();
$("previous").onchange = (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (file) runCli(file);
};
$("verify").onclick = () => runCli(null);
function runCli(previous) {
  const title = previous ? t("compare") : t("verify");
  if (cache === "core" && !navigator.onLine) return notice(t("cliError"));
  if (files.apk.size + (previous?.size || 0) > 128 * 1048576)
    return notice(t("vmLimit"));
  stopVm();
  cliDone = measure(previous ? "compare" : "verify");
  modal(title, el("p", t("loadingVm")));
  const finish = (...nodes) => {
    cliDone?.("error");
    stopVm();
    modal(title, ...nodes);
  };
  vm = new Worker("/verify.js", { type: "module" });
  timeout = setTimeout(() => finish(el("p", t("vmTimeout"))), 90000);
  vm.onerror = () => finish(el("p", t("vmFailed")));
  vm.onmessage = ({ data: { stdout, error } }) => {
    if (error) return finish(el("p", t("vmFailed")));
    if (previous) cliDone?.();
    if (previous)
      return finish(
        el("p", previous.name + " → " + files.apk.name + " · " + t("raw")),
        el("pre", stdout === "No differences found.\n" ? t("noDiff") : stdout),
      );
    const counts = Array.from(stdout.matchAll(/:\s+(\d+)$/gm), (m) =>
      Number(m[1]),
    );
    const same = [
      stats.methods,
      stats.fields,
      stats.strings,
      stats.types,
    ].every((n, i) => n === counts[i]);
    cliDone?.(same ? "ok" : "error");
    finish(
      el("p", same ? t("verified") : t("different")),
      el("pre", stdout),
      el("p", "unkernel · Linux ARM64 · Go CLI · " + t("offline")),
    );
  };
  vm.postMessage({ file: files.apk, previous });
}

$("privacy").onclick = () => {
  const enabled = el("input"),
    exclude = el("input"),
    status = el("p"),
    remove = el("button", t("erase"));
  function toggle(input, key) {
    const label = el("label", undefined, "preference");
    input.type = "checkbox";
    input.setAttribute(
      key === "allow" ? "data-analytics-consent" : "data-analytics-exclude",
      "",
    );
    label.append(input, document.createTextNode(t(key)));
    input.onchange = () => {
      preferences(enabled.checked, exclude.checked);
      refresh();
    };
    return label;
  }
  function refresh() {
    const state = privacy();
    enabled.checked = state.enabled;
    exclude.checked = state.excluded;
    remove.disabled = !state.canErase;
    status.textContent = t(state.allowed ? "on" : "off");
  }
  remove.onclick = async () => {
    remove.disabled = true;
    try {
      await erase();
      refresh();
      status.textContent = t("deleted");
    } catch {
      refresh();
      status.textContent = t("retry");
    }
  };
  refresh();
  modal(
    t("privacy"),
    el("p", t("privacyText")),
    el("p", t("matrixPrivacy")),
    toggle(enabled, "allow"),
    toggle(exclude, "exclude"),
    status,
    remove,
  );
};
function updateView() {
  const finder = view === "find",
    path = pathFor(view, lang),
    base = "https://dexfinder.letvr.com";
  document.body.dataset.view = view;
  document.title = t(finder ? "title" : view + "Title");
  const description = t(finder ? "description" : view + "Intro");
  for (const [selector, value] of [
    ['meta[name="description"]', description],
    ['meta[property="og:description"]', description],
    ['meta[property="og:title"]', document.title],
    ['meta[property="og:url"]', base + path],
    ['meta[property="og:image"]', base + preview(view, lang)],
  ])
    document.querySelector(selector).content = value;
  document.querySelector('link[rel="canonical"]').href = base + path;
  const schema = document.querySelector('script[type="application/ld+json"]');
  schema.textContent = JSON.stringify({
    ...JSON.parse(schema.textContent),
    name: document.title,
    description,
    url: base + path,
    inLanguage: tags[lang],
  });
  for (const n of document.querySelectorAll("[hreflang]")) {
    const l = n.hreflang.split("-")[0];
    n.href =
      base + (l === "x" && finder ? "/" : pathFor(view, known(l) || "en"));
  }
  const title = $("heroTitle");
  title.replaceChildren();
  if (finder) title.append(t("lead"), el("em", t("accent")), t("tail"));
  else title.textContent = t(view + "Headline");
  $("heroIntro").textContent = t(finder ? "intro" : view + "Intro");
  $("exampleLink").href = finder ? "#examples" : "#toolLearn";
  $("learnLabel").textContent = t(finder ? "examples" : "detailsGuide");
  for (const link of document.querySelectorAll("[data-view-link]")) {
    const id = link.dataset.viewLink;
    link.href = pathFor(id, lang);
    if (view === id) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  if (!finder) {
    $("intakeTip").textContent = t(view + "Tip");
    for (const [type, key] of [
      ["question", "Q"],
      ["answer", "A"],
    ])
      for (const i of [1, 2])
        $(type + i).textContent = t(view + key + (i === 1 ? "" : "2"));
  }
  $("apk").accept =
    view === "hash"
      ? ".apk,.zip,.jar,.aar,.dex"
      : ".apk,.dex,.zip,.aar,.jar,.txt,.csv,.map";
}
function move(next, historyChange = true) {
  if (next === view) return;
  hideExportTools();
  $("notice").hidden = true;
  view = next;
  if (historyChange) {
    const url = new URL(location.href);
    url.pathname = pathFor(view, lang);
    url.hash = "";
    url.searchParams.delete("lang");
    history.pushState(null, "", url);
    interact("tab_" + view);
  }
  updateView();
  requestView();
  scrollTo(0, 0);
}
document.addEventListener("click", (e) => {
  const link = e.target.closest("a[data-view-link]");
  if (
    !link ||
    e.button !== 0 ||
    e.ctrlKey ||
    e.metaKey ||
    e.shiftKey ||
    e.altKey
  )
    return;
  e.preventDefault();
  move(link.dataset.viewLink);
});
addEventListener("popstate", () => {
  const nextLang = known(location.pathname.split("/")[1]);
  if (nextLang && nextLang !== lang) {
    lang = nextLang;
    translate();
  }
  move(viewFromPath(location.pathname), false);
});
$("toolSave").onclick = () => {
  if (!report) return;
  download(
    new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }),
    views[view].slug + ".json",
  );
  action("save_report");
};
function translate() {
  document.documentElement.lang = tags[lang];
  document.title = t("title");
  for (const node of document.querySelectorAll("[data-i]"))
    node.textContent = t(node.dataset.i);
  for (const node of document.querySelectorAll("[data-aria]"))
    node.setAttribute("aria-label", t(node.dataset.aria));
  for (const a of document.querySelectorAll("a[data-tool]"))
    a.href = toolUrl(a.dataset.tool, lang);
  $("brand").href = "/" + lang + "/";
  $("query").placeholder = t("placeholder");
  $("language").value = lang;
  $("style").textContent = t(raw ? "java" : "dex");
  document.querySelector('meta[name="description"]').content = t("description");
  document.querySelector('link[rel="canonical"]').href =
    "https://dexfinder.letvr.com/" + lang + "/";
  document.querySelector('link[rel="manifest"]').href =
    "/" + lang + "/site.webmanifest";
  cacheStatus(cache);
  displayFiles();
  busy(loading);
  exampleHint();
  if (stats) {
    overview(stats);
    if (lastPage) render(lastPage, true);
    if (tree) draw();
  }
  updateView();
  showView();
  initUsage(lang);
}
$("language").onchange = (e) => {
  lang = e.target.value;
  try {
    localStorage.setItem("dexfinder-language", lang);
  } catch {}
  const url = new URL(location.href);
  url.pathname = pathFor(view, lang);
  url.searchParams.delete("lang");
  history.replaceState(null, "", url);
  translate();
  interact("language");
};
$("exampleLink").onclick = () => interact("examples");
$("more").onclick = () => {
  hideExportTools();
  interact("tools");
};
$("moreTools").addEventListener("toggle", () => {
  if ($("moreTools").open) window.LetVR?.scan();
});
for (const a of document.querySelectorAll("[data-dest]"))
  a.addEventListener("click", () => outbound(a.dataset.dest));
translate();
const preset = examples.find((item) => item[0] === params.get("demo"));
if (preset) demo(preset, true);
else if (location.hash === "#cli") $("cli").open = true;
