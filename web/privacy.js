import { preferences, privacy, erase } from "./usage.js";
const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
export function setupPrivacy(t, modal) {
  document.getElementById("privacy").onclick = () => {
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
}
