import { guides, guideFromPath, guideKeys } from "./guides.js";
import { views, viewFromPath } from "./tools.js";
// LetVR event schema v4. Keep this list independent of file metadata, queries and DOM text.
const features = new Set([
  "page",
  "indie_guides",
  "guide_copy",
  "guide_case",
  "guide_toc",
  "guide_apk",
  "android_docs",
  ...guideKeys.flatMap((k) => [guides[k].feature, "read_" + k]),
  ...["find", "align", "dex", "so", "info", "weight"].map((k) => "go_" + k),
  "try_align",
  "try_weight",
  "try_dex",
  "tab_info",
  "tab_sign",
  "tab_hash",
  "tab_dex",
  "tab_so",
  "tab_align",
  "tab_weight",
  "so_analysis",
  "page_16k",
  "apk_size",
  "abi_filter",
  "so_detail",
  "size_basis",
  "size_filter",
  "duplicates",
  "issues_only",
  "tab_find",
  "apk_info",
  "apk_signature",
  "apk_hash",
  "dex_count",
  "save_report",
  "copy_info",
  "copy_cert",
  "copy_hash",
  "copy_assetlinks",
  "dex_hash",
  "hash_cert",
  "cert_pair",
  "compare_cert",
  "compare_hash",
  "dev_apk",
  "indie_dex",
  "indie_16k",
  "dex_dev",
  "guard_dex",
  "apkguard",
  "dex_json",
  "dex_diff",
  "dex_export",
  "dex_compare",
  "dex_indie",
  "shots",
  "icon",
  "github_pages",
  "github_repo",
  "shared_demo",
  "github",
  "letvr",
  "imgc",
  "ainews",
  "vr",
  "json",
  "diff",
  "regex",
  "base64",
  "guide",
  "language",
  "examples",
  "share_demo",
  "sample",
  "analyze",
  "mapping",
  "flags",
  "search_all",
  "search_method",
  "search_field",
  "search_string",
  "search_table",
  "search_caller",
  "search_hidden",
  "trace",
  "verify",
  "compare",
  "export",
  "save_trace",
  "copy_signature",
  "tools",
  "demo_method",
  "demo_java",
  "demo_dex",
  "demo_caller",
  "demo_field",
  "demo_string",
]);
const endpoint = "https://events.letvr.com/v1/";
const optout = "usage-disabled-v2",
  selfTest = "usage-exclude-v1",
  legacy = "usage-consent-v1";
function read(k) {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
function put(k, v) {
  try {
    localStorage.setItem(k, v);
  } catch {}
}
const entry =
  new Map([
    ["github-pages", "github_pages"],
    ["github", "github_repo"],
    ["share", "shared_demo"],
  ]).get(new URLSearchParams(location.search).get("from")) || "page";
function source() {
  if (entry !== "page") return "other";
  try {
    const host = new URL(document.referrer).hostname;
    if (host === "letvr.com" || host.endsWith(".letvr.com")) return "internal";
    if (
      /(^|\.)(google\.[a-z.]+|bing\.com|baidu\.com|duckduckgo\.com)$/.test(host)
    )
      return "search";
    if (/(^|\.)(chatgpt\.com|doubao\.com|perplexity\.ai)$/.test(host))
      return "ai";
    if (
      /(^|\.)(x\.com|twitter\.com|facebook\.com|v2ex\.com|reddit\.com)$/.test(
        host,
      )
    )
      return "social";
    return "other";
  } catch {
    return "direct_or_unknown";
  }
}
const origin = source();
const landing = viewFromPath(location.pathname || "/");
const guide = guideFromPath(location.pathname || "/");
const pageFeature = guide
  ? guides[guide].feature
  : entry === "page" && landing !== "find"
    ? views[landing].feature
    : entry;
let disabled = read(optout) === "yes" || read(legacy) === "no",
  excluded = read(selfTest) === "yes";
let view,
  sequence = 0,
  language,
  active = 0;
const eligible = () =>
  location.origin === "https://dexfinder.letvr.com" &&
  !navigator.webdriver &&
  navigator.doNotTrack !== "1" &&
  !navigator.globalPrivacyControl &&
  !disabled &&
  !excluded &&
  !!globalThis.crypto?.randomUUID;
// BEGIN generated analytics/src/transport.mjs
// Independent daily counters. No identifier, path, query, file or persistent session.
;(() => {
  const host = 'dexfinder.letvr.com'
  if (typeof window === 'undefined' || location.origin !== 'https://' + host ||
      window.top !== window || !document.addEventListener || navigator.webdriver) return
  let sent = false, timer
  const active = () => {
    try {
      return !sent && navigator.onLine !== false && navigator.doNotTrack !== '1' &&
        !navigator.globalPrivacyControl && !document.hidden &&
        localStorage.getItem('usage-disabled-v2') !== 'yes' &&
        localStorage.getItem('usage-exclude-v1') !== 'yes' &&
        localStorage.getItem('usage-consent-v1') !== 'no' &&
        !(Number(localStorage.getItem('usage-pause-until-v1')) > Date.now()) &&
        !(Number(localStorage.getItem('usage-load-until-v1')) > Date.now())
    } catch { return false }
  }
  const count = () => {
    if (!active()) return
    sent = true
    clearTimeout(timer)
    for (const name of ['pointerdown','keydown','wheel','touchstart']) window.removeEventListener(name,trust,true)
    document.removeEventListener('visibilitychange',schedule)
    window.removeEventListener('focus',schedule)
    window.removeEventListener('blur',schedule)
    let entry = true
    try {
      entry = performance.getEntriesByType('navigation')[0]?.type !== 'reload' &&
        (!document.referrer || new URL(document.referrer).origin !== location.origin)
    } catch {}
    fetch('https://events.letvr.com/v1/events?load=1', {
      method:'POST',headers:{'Content-Type':'text/plain'},body:entry?'entry':'page',
      credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,redirect:'error'
    }).then(r=>{
      if (r.status===429) {
        const delay = Math.min(86400,Math.max(1,Number(r.headers.get('Retry-After'))||900))
        try { localStorage.setItem('usage-load-until-v1',String(Date.now()+delay*1000)) } catch {}
      }
    }).catch(()=>{})
  }
  function trust(e){ if (e.isTrusted) count() }
  function schedule(){
    clearTimeout(timer)
    if(!active()) return
    if(host!=='apprank.letvr.com') count()
    else if(document.hasFocus()) timer=setTimeout(()=>{if(document.hasFocus())count()},12000)
  }
  if(host==='apprank.letvr.com'){
    for (const name of ['pointerdown','keydown','wheel','touchstart']) window.addEventListener(name,trust,{capture:true,passive:true})
    window.addEventListener('focus',schedule)
    window.addEventListener('blur',schedule)
  }
  document.addEventListener('visibilitychange',schedule)
  schedule()
})()
// Self-contained so the same sender also runs in classic scripts and offline bundles.
function createTransport(endpoint, allowed, recovered) {
  const key = 'usage-pause-until-v1'
  const pending = new Set()
  let queue = [], timer, until = 0, epoch = 0
  const doc = globalThis.document
  function active() {
    if (!allowed() || navigator.onLine === false) return false
    try {
      const saved = Number(localStorage.getItem(key))
      if (saved > Date.now() && saved <= Date.now() + 86400000) until = Math.max(until, saved)
    } catch {}
    return Date.now() >= until
  }
  function cancel() {
    epoch++
    queue = []
    if (timer != null) clearTimeout(timer)
    timer = undefined
  }
  function pause(response) {
    cancel()
    const seconds = Number(response.headers?.get?.('retry-after'))
    until = Date.now() + (seconds > 0 ? Math.min(seconds, 86400) : 900) * 1000
    try { localStorage.setItem(key, String(until)) } catch {}
  }
  async function post(batch, version) {
    const body = JSON.stringify(batch.length === 1 ? batch[0] : batch)
    const health = {}
    for (let i = 0; i < 2 && version === epoch && active(); i++) {
      let response
      try {
        response = await fetch(endpoint, {
          method: 'POST', body, credentials: 'omit', redirect: 'error',
          referrerPolicy: 'no-referrer', keepalive: true,
          headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        })
      } catch {}
      if (version !== epoch || !allowed()) return
      if (response?.ok) {
        if (i && !batch.some(e => e.event === 'measurement_health'))
          recovered?.({...health, retries: 1, retry_recovered: 1})
        return
      }
      if (response?.status === 429) { pause(response); return }
      if (response && response.status < 500) return
      if (i || doc?.hidden || batch.some(e => e.event === 'measurement_health')) return
      health.transport_failed = 1
      health[response ? 'server_failed' : 'network_failed'] = 1
      await new Promise(resolve => setTimeout(resolve, 800))
    }
  }
  function flush() {
    if (timer != null) clearTimeout(timer)
    timer = undefined
    if (!queue.length) return
    const batch = queue
    queue = []
    if (!active()) return
    const request = post(batch, epoch).catch(() => {})
    pending.add(request)
    request.then(() => pending.delete(request))
  }
  function enqueue(event) {
    if (!active()) return
    if (queue.length && queue[0].view_id !== event.view_id) flush()
    queue.push(event)
    if (queue.length >= 8 || doc?.hidden || typeof setTimeout !== 'function') flush()
    else if (timer == null) timer = setTimeout(flush, 180)
  }
  doc?.addEventListener?.('visibilitychange', () => { if (doc.hidden) flush() })
  globalThis.addEventListener?.('pagehide', flush)
  globalThis.addEventListener?.('storage', e => {
    if (e.key === key && Number(e.newValue) > Date.now()) cancel()
  })
  return { enqueue, flush, cancel, drain: () => Promise.allSettled([...pending]) }
}
// END generated transport
const delivery = createTransport(endpoint + "events", eligible);
function post(path, data) {
  return fetch(endpoint + path, {
    method: "POST",
    body: JSON.stringify(data),
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    headers: { "Content-Type": "application/json" },
    keepalive: true,
  });
}
function emit(event, feature, fields = {}) {
  if (
    !eligible() ||
    !navigator.onLine ||
    !features.has(feature) ||
    sequence >= 200
  )
    return;
  if (!view) {
    view = crypto.randomUUID();
    emit("page_viewed", pageFeature);
    if (event === "page_viewed") return;
  }
  const payload = {
    schema_version: 4,
    event_id: crypto.randomUUID(),
    view_id: view,
    visitor_id: view,
    session_id: view,
    site: "dexfinder",
    page: "",
    kind: guide === "home" ? "directory" : guide ? "article" : "tool",
    locale: language,
    sequence: ++sequence,
    source: origin,
    event,
    feature,
    ...fields,
  };
  delivery.enqueue(payload);
  if (["ref_click", "ref_goal", "content_action"].includes(event) ||
      (event === "feature_interacted" && /^(try_|go_|read_|guide_apk$|language$)/.test(feature))) delivery.flush();
}
export function initUsage(locale) {
  if (!view) language = locale; // Keep one reporting locale per page view.
  if (!view) emit("page_viewed", "page");
  globalThis.letvrSink = (event, slot) => emit(event, slot);
  globalThis.LetVR?.connect(globalThis.letvrSink);
}
export function reading(percent) {
  if (guide && guide !== "home" && [25, 50, 75, 90].includes(percent))
    emit("reading_progress", pageFeature, {
      action: "read_" + percent,
      evidence: "viewport_progress",
    });
}
export function interact(feature) {
  emit("feature_interacted", feature, {
    action: "click",
    evidence: "trusted_browser_event",
  });
}
export function outbound(feature) {
  interact(feature);
  emit("content_action", feature, {
    action: "outbound_link",
    link_role: ["github", "android_docs"].includes(feature)
      ? "reference"
      : "recommendation",
    evidence: "trusted_browser_event",
  });
}
export function action(feature, copy) {
  emit(
    "result_action",
    feature,
    copy === undefined
      ? {
          action: "download_requested",
          export_format: "json",
          evidence: "download_link",
        }
      : {
          action: copy ? "copy_succeeded" : "copy_failed",
          evidence: "clipboard_api",
        },
  );
}
export function start(feature) {
  if (!eligible() || !navigator.onLine || !features.has(feature))
    return () => {};
  interact(feature);
  const t = performance.now(),
    id = view,
    base = { task_scope: "worker_job", attempt_id: crypto.randomUUID() };
  emit("attempt_started", feature, { ...base, evidence: "worker_request" });
  let closed = false;
  return (outcome = "ok") => {
    if (closed || !id || id !== view) return;
    closed = true;
    const ms = performance.now() - t;
    const result = {
      ok: "operation_completed",
      empty: "search_no_results",
      cancel: "operation_cancelled",
      error: "error_observed",
    }[outcome];
    const fields = {
      ...base,
      evidence: outcome === "cancel" ? "worker_terminate" : "worker_terminal",
      duration_bucket:
        ms < 1000 ? "<1s" : ms < 5000 ? "1-5s" : ms < 30000 ? "5-30s" : "30s+",
    };
    if (outcome === "error")
      Object.assign(fields, {
        error_category: "processing_failed",
        validation_phase: "execution",
      });
    if (result) emit(result, feature, fields);
    if (
      outcome === "ok" &&
      [
        "analyze",
        "apk_info",
        "apk_signature",
        "dex_count",
        "so_analysis",
        "page_16k",
        "apk_size",
      ].includes(feature)
    )
      globalThis.LetVR?.goal("analyze");
  };
}
export const privacy = () => ({
  enabled: !disabled,
  excluded,
  allowed: eligible(),
  canErase: !!view,
});
export function preferences(enabled, exclude) {
  if (!enabled || exclude) delivery.cancel();
  disabled = !enabled;
  excluded = exclude;
  put(optout, disabled ? "yes" : "no");
  put(selfTest, exclude ? "yes" : "no");
  if (enabled && read(legacy) === "no") put(legacy, "yes");
  initUsage(language);
}
export async function erase() {
  disabled = true;
  put(optout, "yes");
  globalThis.LetVR?.scan();
  if (view) {
    delivery.cancel();
    await delivery.drain();
    const r = await post("erase", { site: "dexfinder", visitor_id: view });
    if (!r.ok) throw Error();
    view = null;
  }
}
addEventListener("storage", () => {
  disabled = read(optout) === "yes" || read(legacy) === "no";
  excluded = read(selfTest) === "yes";
  initUsage(language);
});
setInterval(() => {
  if (
    view &&
    document.visibilityState === "visible" &&
    document.hasFocus() &&
    eligible() &&
    navigator.onLine
  ) {
    active++;
    if (active === 15 || active === 60)
      emit("page_engaged", "page", { action: "active_" + active + "s" });
  }
}, 1000);
