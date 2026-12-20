const $ = (id) => document.getElementById(id);
const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
const fmt = (n) => n.toLocaleString("en-US");
const size = (file) => (file.size / 1048576).toFixed(2) + " MB";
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
  vm?.terminate();
  vm = null;
  clearTimeout(timeout);
}
$("close").onclick = () => $("modal").close();
$("modal").onclose = () => {
  if (!$("modal").open) stopVm();
};
$("help").onclick = () =>
  modal(
    "使用指南",
    ...[
      "1　选择 APK 或原始 DEX。JAR、AAR 和 ZIP 需含 classes*.dex。解压后的 DEX 总量上限 256 MiB，手机可处理的大小取决于可用内存。",
      "2　可同时拖入同一构建版本的 ProGuard / R8 mapping.txt，或导入 Android hiddenapi-flags.csv 标记直接引用。每份辅助文件最大 128 MiB。",
      "3　搜索 requestLocationUpdates、android.location.LocationManager#requestLocationUpdates 或完整 DEX 签名。选择“按调用者查找”可列出匹配方法内部的引用，结果中的次数和调用链按全包统计。",
      "4　点选引用查看调用链。偏移量是方法内的首个指令位置，以 16 位为单位。每个目标最多展开 500 个节点，最深 12 层。JSON 导出包含当前检索的直接调用方。",
      "5　CLI 核验和版本对比通过 unkernel 在本地运行原版 Go 工具，需要浏览器支持 JSPI。它们使用原始名称，不读取 mapping。分析只覆盖静态引用，不运行 APK。",
      "显示“离线就绪”后可断网重新打开。浏览器仅缓存程序和公开示例。重新导入或关闭标签页会释放当前分析数据。",
    ].map((t) => el("p", t)),
  );
$("licenses").onclick = () => {
  const links = [
    ["DexFinder · Apache 2.0", "license.txt"],
    [
      "GitHub · JuneLeGency/dexfinder",
      "https://github.com/JuneLeGency/dexfinder",
    ],
    ["Lucide · ISC", "icons.txt"],
    ["unkernel SDK · MIT", "vm/LICENSE-MIT.txt"],
    ["unkernel · GPL 2.0", "vm/LICENSE.txt"],
    ["unkernel 组件与来源", "vm/THIRD-PARTY.md.txt"],
    [
      "unkernel 源码与构建 · 8c60aa6",
      "https://github.com/pithings/unkernel/tree/8c60aa6",
    ],
  ];
  modal(
    "开源许可",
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
if ("serviceWorker" in navigator) {
  navigator.serviceWorker
    .register("./sw.js")
    .then((reg) => {
      reg.installing?.addEventListener("statechange", (e) => {
        if (e.target.state === "redundant" && !reg.active)
          $("offline").textContent = "未缓存";
      });
      return navigator.serviceWorker.ready;
    })
    .then(() => {
      $("offline").textContent = "离线就绪";
      $("offline").className = "ready";
    })
    .catch(() => ($("offline").textContent = "未缓存"));
} else $("offline").textContent = "本地处理";
const hints = {};
for (const kind of ["apk", "mapping", "flags"]) {
  const id = kind + "Name";
  hints[id] = $(id).textContent;
  $(kind + "Btn").onclick = () => $(kind).click();
  $(kind).onchange = (e) => {
    accept(e.target.files, kind);
    e.target.value = "";
  };
}
hints.apkHint = $("apkHint").textContent;
function displayFiles() {
  for (const kind of ["apk", "mapping", "flags"]) {
    const file = files[kind],
      id = kind + "Name";
    $(id).textContent = file?.name || hints[id];
    $(id).title = file?.name || "";
    if (kind !== "apk")
      $("remove" + (kind === "mapping" ? "Mapping" : "Flags")).hidden = !file;
  }
  $("apkHint").textContent = files.apk
    ? size(files.apk) + " · 点击更换文件"
    : hints.apkHint;
  $("choose").firstChild.nodeValue = files.apk ? "更换文件 " : "选择文件 ";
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
      notice("文件类型不匹配，请检查扩展名");
      continue;
    }
    if (!file.size || file.size > (kind === "apk" ? 512 : 128) * 1048576) {
      notice("文件为空或超过大小限制");
      continue;
    }
    files[kind] = file;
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
  for (const btn of document.querySelectorAll(".intake button"))
    btn.disabled = state && btn.id !== "cancel";
  $("cancel").hidden = !state;
  $("start").firstChild.nodeValue = state ? "正在分析… " : "开始分析 ";
}
function reset(clear = true) {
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
$("sample").onclick = async () => {
  const token = ++seq;
  busy(true);
  try {
    const get = async (path, name) => {
      const r = await fetch(path);
      if (!r.ok) throw Error("示例尚未缓存");
      return new File([await r.blob()], name);
    };
    const [apk, mapping] = await Promise.all([
      get("sample.bin", "DexFinderDemo.apk"),
      get("sample.txt", "mapping.txt"),
    ]);
    if (token !== seq) return;
    files = { apk, mapping };
    displayFiles();
    $("query").value = "requestLocationUpdates";
    analyze();
  } catch (e) {
    if (token === seq) {
      busy(false);
      notice(String(e));
    }
  }
};
$("start").onclick = () => {
  if (files.apk) analyze();
  else $("apk").click();
};
function analyze() {
  busy(true);
  started = performance.now();
  worker = new Worker("./worker.js", { type: "module" });
  worker.onerror = () => {
    reset(false);
    notice("分析线程已停止，请检查浏览器内存和离线缓存");
  };
  worker.onmessage = ({ data: { op, seq: reply, result, error } }) => {
    if (op !== "export" && reply !== seq) return;
    if (op === "export") $("export").disabled = false;
    if (error) {
      if (op === "load") reset(false);
      notice("分析失败 · " + error);
      return;
    }
    if (op === "load") overview(result);
    if (op === "search") render(result);
    if (op === "trace") {
      tree = result;
      draw();
    }
    if (op === "export") download(result, "dexfinder.json");
  };
  worker.postMessage({ op: "load", args: files, seq: ++seq });
}
function overview(info) {
  stats = info;
  busy(false);
  $("home").hidden = true;
  $("work").hidden = false;
  scrollTo(0, 0);
  $("fileName").textContent = files.apk.name;
  $("metadata").textContent = [
    stats.manifest?.package,
    size(files.apk),
    stats.files.length + " 个 DEX",
    Math.round(performance.now() - started) + " ms",
    stats.mapping ? "Mapping 匹配 " + fmt(stats.mapped) + " 个类型" : "",
    files.flags ? "已加载 API 列表" : "",
  ]
    .filter(Boolean)
    .join("  ·  ");
  if (stats.mapping && !stats.mapped)
    notice("Mapping 没有匹配任何类型，请检查构建版本");
  $("metrics").replaceChildren();
  for (const [label, key, scope] of [
    ["定义类", "classes", "all"],
    ["方法引用", "methods", "method"],
    ["字段引用", "fields", "field"],
    ["代码字符串", "strings", "string"],
    ["受限 API", "hidden", "hidden"],
  ]) {
    const btn = el("button", label);
    btn.append(
      el("strong", key === "hidden" && !files.flags ? "—" : fmt(stats[key])),
    );
    btn.dataset.scope = scope;
    btn.onclick = () => {
      if (key === "classes") return showManifest();
      $("scope").value = scope;
      search();
    };
    $("metrics").append(btn);
  }
  search();
}
function showManifest() {
  const m = stats.manifest;
  const sections = [
    el(
      "p",
      fmt(stats.classes) + " 个定义类 · " + fmt(stats.types) + " 个引用类型",
    ),
  ];
  if (m)
    sections.push(
      el("b", m.package),
      el(
        "p",
        "版本 " +
          (m.version ?? "—") +
          "  ·  minSdk " +
          (m.min ?? "—") +
          "  ·  targetSdk " +
          (m.target ?? "—"),
      ),
      el("b", "入口 Activity"),
      el("p", m.activities.join("\n") || "无"),
      el("b", "声明权限"),
      el("p", m.permissions.join("\n") || "无"),
    );
  else sections.push(el("p", "没有可读取的 AndroidManifest.xml"));
  modal(
    "应用信息",
    ...sections,
    el("b", "DEX 文件"),
    el(
      "pre",
      stats.files
        .map(
          (f) =>
            f.name +
            "  ·  " +
            fmt(f.classes) +
            " 类  ·  " +
            fmt(f.methods) +
            " 方法 ID",
        )
        .join("\n"),
    ),
  );
}
$("manifest").onclick = showManifest;
const criteria = () => [$("query").value.trim(), $("scope").value];
let searchTimer;
function search(start = 0) {
  clearTimeout(searchTimer);
  offset = start;
  selected = tree = null;
  split.classList.remove("focused");
  for (const btn of $("metrics").children)
    btn.classList.toggle(
      "active",
      btn.dataset.scope !== "all" && btn.dataset.scope === $("scope").value,
    );
  $("prev").disabled = $("next").disabled = true;
  $("rows").replaceChildren(el("p", "检索中…"));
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
  searchTimer = setTimeout(() => search(), 180);
};
$("scope").onchange = () => search();
$("prev").onclick = () => search(offset - 60);
$("next").onclick = () => search(offset + 60);
$("back").onclick = () => split.classList.remove("focused");
function render({ rows, total }) {
  $("matches").textContent = fmt(total) + " 项结果";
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
          ? "请重新导入并添加 hiddenapi-flags.csv。"
          : "没有找到匹配项，请尝试其他关键字或范围。",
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
      el("b", primary || "（空字符串）"),
      el("small", r.kind === "string" ? "字符串" : owner),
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
  select(rows[0], false);
}
function select(row, focus) {
  selected = row;
  tree = null;
  if (focus) split.classList.add("focused");
  for (const b of $("rows").children)
    b.classList.toggle("active", +b.dataset.id === row.id);
  $("tree").replaceChildren(el("p", "正在追踪…"));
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
  $("style").textContent = raw ? "Java 名称" : "DEX 签名";
  if (tree) draw();
};
function draw() {
  const root = el("div", undefined, "root");
  root.append(el("b", (raw ? tree.api : tree.label) || "（空字符串）"));
  if (tree.kind !== "string")
    root.append(el("code", raw ? tree.label : tree.api));
  if (tree.flag) root.append(el("strong", "受限 API · " + tree.flag));
  const copy = el("button", "复制原文");
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(tree.api);
      notice("已复制");
    } catch {
      notice("请选中文字手动复制");
    }
  };
  const save = el("button", "导出调用链");
  save.onclick = () =>
    download(
      new Blob([JSON.stringify(tree, null, 2)], { type: "application/json" }),
      "trace.json",
    );
  root.append(el("div", fmt(tree.count) + " 次引用"), copy, save);
  const target = $("tree");
  target.replaceChildren(root);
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
            item.occurrences +
            " 次" +
            "  ·  +0x" +
            item.pc.toString(16) +
            (item.cycle
              ? "  ·  循环调用"
              : !item.callers && item.count
                ? "  ·  已达深度上限"
                : ""),
        ),
      );
      block.open = level < 2;
      block.append(title);
      branch(block, item, level + 1);
      parent.append(block);
    }
    if (node.truncated)
      parent.append(el("p", "已达到 500 个节点的显示上限，请降低深度。"));
  }
  branch(target, tree, 1);
  if (!tree.count)
    target.append(el("p", "字符串表中存在，未发现代码直接引用。"));
}
function download(blob, name) {
  const link = el("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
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
  const title = previous ? "版本对比" : "CLI 核验";
  if (files.apk.size + (previous?.size || 0) > 128 * 1048576)
    return notice("CLI 模式支持合计 128 MiB 以内的文件");
  stopVm();
  modal(
    title,
    el(
      "p",
      "正在通过 unkernel 启动本地 Linux，运行 ARM64 版 Go CLI。关闭窗口可取消。",
    ),
  );
  const finish = (...nodes) => {
    stopVm();
    modal(title, ...nodes);
  };
  vm = new Worker("./verify.js", { type: "module" });
  timeout = setTimeout(
    () => finish(el("p", "CLI 运行超时，请尝试较小的文件。")),
    90000,
  );
  vm.onerror = () =>
    finish(el("p", "无法启动 unkernel，请检查离线缓存和 JSPI 支持。"));
  vm.onmessage = ({ data: { stdout, error } }) => {
    if (error) return finish(el("p", error));
    if (previous)
      return finish(
        el("p", previous.name + " → " + files.apk.name + " · 原始引用"),
        el(
          "pre",
          stdout === "No differences found.\n" ? "未发现引用差异。" : stdout,
        ),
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
    finish(
      el(
        "p",
        same
          ? "核验通过，四项统计与 Rust 一致。"
          : "统计存在差异，请检查输入和指令类型。",
      ),
      el("pre", stdout),
      el("p", "unkernel · Linux ARM64 · Go CLI · 无网络"),
    );
  };
  vm.postMessage({ file: files.apk, previous });
}
