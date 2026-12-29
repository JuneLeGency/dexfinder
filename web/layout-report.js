import { interact } from "./usage.js";

function bytes(n) {
  const units = ["B", "KiB", "MiB", "GiB", "TiB", "PiB"];
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return Number(n.toFixed(2)) + " " + units[i];
}
const hex = (n) => "0x" + n.toString(16);
const bySize = (key) => (a, b) => b[key] - a[key];

export function renderLayout({
  layout: data,
  view,
  t,
  fmt,
  node,
  block,
  button,
  next,
  state,
}) {
  const { entries, libraries, abis, categories, payload } = data;
  const prefs = (state[view] ??= {
    basis: "packed",
    filter: "",
    query: "",
    issues: false,
  });
  const line = (...children) => {
    const el = node("div", "layoutLine");
    el.append(...children);
    return el;
  };
  function amount(n) {
    const el = node("code", "amount", bytes(n));
    el.title = fmt(n) + " B";
    return el;
  }
  function numbers(section, items) {
    const box = node("div", "layoutTotals");
    for (const [key, value] of items) {
      const cell = node("div");
      cell.append(node("small", null, t(key)), node("strong", null, value));
      box.append(cell);
    }
    section.append(box);
  }
  // Only build visible rows. Filtering always covers the whole report.
  function pages(section) {
    const list = node("div", "layoutList");
    let start, items, row;
    const more = button(t("showMoreFiles"), () => {
      const end = Math.min(items.length, start + 10);
      for (; start < end; start++) list.append(row(items[start]));
      more.hidden = start >= items.length;
    });
    section.append(list, more);
    return (results, build) => {
      items = results;
      row = build;
      start = 0;
      list.replaceChildren();
      more.onclick();
    };
  }
  function filter(section, choices, apply) {
    const select = node("select"),
      query = node("input"),
      count = node("b");
    select.setAttribute("aria-label", choices[0][1]);
    for (const [id, name] of choices) select.add(new Option(name, id));
    select.value = prefs.filter;
    query.type = "search";
    query.autocomplete = "off";
    query.spellcheck = false;
    query.placeholder = t("pathFilter");
    query.value = prefs.query;
    query.setAttribute("aria-label", query.placeholder);
    const controls = line(select, query, count);
    controls.classList.add("fileFilters");
    section.append(controls);
    const display = pages(section);
    function update() {
      prefs.filter = select.value;
      prefs.query = query.value;
      const term = prefs.query.toLowerCase().trim();
      const [items, row] = apply(
        (path) => !term || path.toLowerCase().includes(term),
      );
      count.textContent = fmt(items.length);
      display(items, row);
    }
    select.onchange = () => {
      interact(view === "weight" ? "size_filter" : "abi_filter");
      update();
    };
    query.oninput = update;
    update();
    return { update, select, controls };
  }
  function bars(section, groups, total, basis, onChoose) {
    const list = node("div", "sizeBars");
    for (const [id, name, value] of groups.sort(
      (a, b) => b[2][basis] - a[2][basis],
    )) {
      const n = value[basis];
      const row = node(
        onChoose && id !== "overhead" ? "button" : "div",
        "sizeBar",
      );
      if (row.tagName === "BUTTON") row.onclick = () => onChoose(id);
      const bar = node("progress");
      bar.max = total || 1;
      bar.value = n;
      bar.setAttribute("aria-label", name);
      row.append(
        node(
          "span",
          null,
          name + (value.count ? " · " + fmt(value.count) : ""),
        ),
        bar,
        amount(n),
        node("small", null, ((100 * n) / (total || 1)).toFixed(1) + "%"),
      );
      list.append(row);
    }
    section.append(list);
    return list;
  }
  if (view === "weight") {
    const overview = block(t("breakdown"));
    numbers(overview, [
      ["weightTab", bytes(data.bytes)],
      ["fileTotal", fmt(payload.count)],
      ["expanded", bytes(payload.expanded)],
      ["repeatFiles", fmt(data.duplicates.length)],
    ]);
    const tabs = line();
    overview.append(tabs);
    const files = block(t("largest"));
    const choices = [
      ["", t("allFiles")],
      ...Object.keys(categories).map((k) => [k, t(k)]),
    ];
    const { update, select, controls } = filter(files, choices, (match) => {
      const result = entries
        .filter(
          (e) => (!prefs.filter || prefs.filter === e.kind) && match(e.path),
        )
        .sort(bySize(prefs.basis));
      return [
        result,
        (e) => {
          const column = node("div", "fileName");
          column.append(
            node("code", null, e.path),
            node(
              "small",
              null,
              t(e.kind) + " · " + t(e.stored ? "zipStored" : "zipPacked"),
            ),
          );
          const metrics = node("div", "fileValues");
          for (const k of ["packed", "expanded"]) {
            const value = amount(e[k]);
            value.classList.toggle("basis", prefs.basis === k);
            metrics.append(line(node("small", null, t(k)), value));
          }
          return line(column, metrics);
        },
      ];
    });
    const charts = node("div");
    let chart;
    function refresh() {
      chart?.remove();
      for (const tab of tabs.children)
        tab.setAttribute("aria-pressed", tab.dataset.basis === prefs.basis);
      const groups = Object.entries(categories).map(([key, v]) => [
        key,
        t(key),
        v,
      ]);
      if (prefs.basis === "packed")
        groups.push(["overhead", t("overhead"), { packed: data.overhead }]);
      chart = bars(
        charts,
        groups,
        prefs.basis === "packed" ? data.bytes : payload.expanded,
        prefs.basis,
        (key) => {
          select.value = key;
          controls.querySelector("input").value = "";
          select.onchange();
          select.focus();
          files.scrollIntoView({ block: "start" });
        },
      );
    }
    for (const k of ["packed", "expanded"]) {
      const tab = button(t(k), () => {
        prefs.basis = k;
        interact("size_basis");
        refresh();
        update();
      });
      tab.dataset.basis = k;
      tabs.append(tab);
    }
    overview.append(charts, node("p", "reportHint", t("weightA")));
    refresh();
    const dup = block(
      t("repeatFiles") + " · " + fmt(data.duplicates.length),
      t("weightA2"),
    );
    if (data.duplicate_skips)
      dup.append(
        node(
          "p",
          "reportWarning",
          t("skippedFiles", fmt(data.duplicate_skips)),
        ),
      );
    if (data.duplicates.length) {
      const jump = button(t("repeatFiles") + " ↓", () =>
        dup.scrollIntoView({ block: "start" }),
      );
      overview.append(line(jump, next("so"), next("dex")));
    }
    pages(dup)(data.duplicates, (group) => {
      const first = entries[group[0]];
      const box = node("details", "library");
      const heading = node("summary");
      heading.append(
        node(
          "code",
          null,
          group.length + " × " + bytes(first.expanded) + " · " + first.path,
        ),
      );
      box.append(heading);
      box.ontoggle = () => {
        if (!box.open || box.children.length > 1) return;
        interact("duplicates");
        pages(box)(group, (i) =>
          line(
            node("code", "fileName", entries[i].path),
            amount(entries[i].packed),
          ),
        );
      };
      return box;
    });
    return data;
  }
  const check = view === "align";
  const title = block(
    check ? "16 KB · " + t(data.status) : t("abi"),
    check ? t("alignA2") : t("soA"),
  );
  title.dataset.status = data.status;
  if (!libraries.length) {
    if (check) title.append(node("p", "reportHint", t("soA")));
    else title.append(node("p", "reportWarning", t("noLibs")));
    return data;
  }
  const count = (k) => libraries.filter((l) => l.status === k).length;
  if (check) {
    numbers(title, [
      ["pass", count("pass")],
      ["fail", count("fail")],
      ["unknown", count("unknown") + count("outside")],
      ["otherAbi", count("otherAbi")],
    ]);
    const guide = node("a", "reportAction", t("readGuide") + " ↗");
    guide.href = "https://developer.android.com/guide/practices/page-sizes";
    guide.target = "_blank";
    guide.rel = "noopener noreferrer";
    title.append(node("p", "reportHint", t("alignA")), line(guide, next("so")));
  } else {
    const total = categories.native;
    numbers(title, [
      ["native", fmt(libraries.length)],
      ["abi", fmt(Object.keys(abis).length)],
      ["packed", bytes(total.packed)],
      ["expanded", bytes(total.expanded)],
    ]);
    const groups = Object.entries(abis).map(([a, b]) => [a, a, b]);
    const other = libraries.filter((l) => !l.abi);
    if (other.length)
      groups.push([
        "",
        t("outside"),
        {
          count: other.length,
          packed: other.reduce((n, l) => n + entries[l.entry].packed, 0),
        },
      ]);
    bars(title, groups, total.packed, "packed");
    title.append(
      line(
        node("b", null, "16 KB · " + t(data.status)),
        next("align"),
        next("weight"),
      ),
    );
  }
  function library(l) {
    const { elf: h } = l,
      e = entries[l.entry];
    const box = node("details", "library"),
      head = node("summary");
    box.dataset.status = l.status;
    head.append(
      node("code", null, e.path),
      node("b", "statusTag", t(l.issue || l.status)),
    );
    const details = node("div", "elfData");
    const test = (v) =>
      v === null ? t("unknown") : t(v ? "aligned" : "misaligned");
    const min = h && Math.min(...h.loads.map((s) => s.align));
    const elf =
      "ELF · " + test(h?.aligned ?? null) + (h ? " · " + bytes(min) : "");
    const zip = "ZIP · " + (e.stored ? test(l.zip_aligned) : t("zipSkip"));
    head.append(
      node(
        "small",
        null,
        check
          ? elf + "  /  " + zip
          : [
              h ? h.arch + " · ELF" + h.bits : "ELF ?",
              bytes(e.packed) + " → " + bytes(e.expanded),
              t(e.stored ? "zipStored" : "zipPacked"),
            ].join("  /  "),
      ),
    );
    box.append(head, details);
    box.ontoggle = () => {
      if (!box.open || details.childElementCount) return;
      interact("so_detail");
      function field(label, value) {
        details.append(line(node("b", null, label), node("code", null, value)));
      }
      field(
        "ZIP",
        zip + " · " + fmt(l.data_offset) + " B · " + hex(l.data_offset),
      );
      if (data.extract_native_libs !== null)
        field("extractNativeLibs", data.extract_native_libs);
      if (!e.stored && ["false", "0"].includes(data.extract_native_libs))
        details.append(node("p", "reportWarning", t("compressedConflict")));
      if (!h) {
        details.append(node("p", "reportHint", t("badElf")));
        return;
      }
      field(h.arch + " · ELF" + h.bits, elf);
      field("SONAME", h.soname || "—");
      field("DT_NEEDED", h.needed.join(", ") || "—");
      if (!h.dynamic_complete)
        details.append(node("p", "reportHint", t("incomplete")));
      for (const s of h.loads)
        field(
          "LOAD " + s.flags,
          "p_align " +
            hex(s.align) +
            " · " +
            bytes(s.align) +
            " · " +
            test(s.aligned) +
            " · offset " +
            hex(s.offset) +
            " · vaddr " +
            hex(s.address),
        );
    };
    return box;
  }
  const section = block(t("libList"));
  const choices = [["", t("allAbi")], ...Object.keys(abis).map((k) => [k, k])];
  if (libraries.some((l) => !l.abi)) choices.push(["/", t("outside")]);
  const order = { fail: 0, unknown: 1, outside: 2, pass: 3, otherAbi: 4 };
  const { controls, update } = filter(section, choices, (match) => {
    const matches = libraries.filter(
      (l) =>
        (!prefs.filter || (l.abi ?? "/") === prefs.filter) &&
        (!prefs.issues || order[l.status] < 3) &&
        match(entries[l.entry].path),
    );
    matches.sort(
      (a, b) =>
        (check && order[a.status] - order[b.status]) ||
        entries[b.entry].expanded - entries[a.entry].expanded,
    );
    return [matches, library];
  });
  if (check) {
    const only = button(t("issuesOnly"), () => {
      prefs.issues = !prefs.issues;
      only.setAttribute("aria-pressed", prefs.issues);
      interact("issues_only");
      update();
    });
    only.setAttribute("aria-pressed", prefs.issues);
    controls.append(only);
  }
  return {
    ...data,
    libraries: libraries.map((l) => ({ ...l, path: entries[l.entry].path })),
  };
}
