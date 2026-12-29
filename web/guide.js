import { message } from "./locale.js";
import { action, initUsage, interact, outbound, reading } from "./usage.js";
import { setupPrivacy } from "./privacy.js";

const { locale, guideId } = document.body.dataset;
const t = (key) => message(locale, key);
initUsage(locale);
const modal = document.getElementById("modal");
setupPrivacy(t, (title, ...nodes) => {
  document.getElementById("title").textContent = title;
  document.getElementById("content").replaceChildren(...nodes);
  modal.showModal();
});
document.getElementById("close").onclick = () => modal.close();
if ("serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js").catch(() => {});
const tabs = document.querySelectorAll(".tabsG button");
function display(active) {
  tabs.forEach((button, i) => {
    button.setAttribute("aria-pressed", active === i);
    document.getElementById(button.getAttribute("aria-controls")).hidden =
      active !== i;
  });
}
display(0);
tabs.forEach(
  (tab, i) =>
    (tab.onclick = () => {
      display(i);
      interact("guide_case");
    }),
);
for (const button of document.querySelectorAll("[data-copy]")) {
  button.onclick = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(
        button.nextElementSibling.textContent,
      );
      ok = true;
    } catch {}
    action("guide_copy", ok);
    button.textContent = t(ok ? "copied" : "manual");
    setTimeout(() => (button.textContent = t("copyValue")), 2400);
  };
}
function follow(event) {
  if (!event.isTrusted || (event.type === "auxclick" && event.button !== 1))
    return;
  const a = event.target.closest("a");
  if (!a) return;
  if (a.dataset.guide) {
    interact("read_" + a.dataset.guide);
    if (guideId === "home") window.LetVR?.goal("choose_guide");
  } else if (a.dataset.open) interact("go_" + a.dataset.open);
  else if (a.hasAttribute("data-sample")) interact("try_" + guideId);
  else if (a.hasAttribute("data-apk")) interact("guide_apk");
  else if (a.hasAttribute("data-reference")) outbound("android_docs");
  else if (a.hreflang) interact("language");
  else if (a.hash.startsWith("#step-")) interact("guide_toc");
}
document.addEventListener("click", follow);
document.addEventListener("auxclick", follow);
const steps = document.getElementById("steps");
if (steps) {
  const links = document.querySelectorAll(".tocG a[href^='#']");
  const reached = new Set();
  // Back/forward restoration and anchor jumps alone are not reading signals.
  let lastY = scrollY,
    scrollIntent = false;
  const mark = (event) => {
    if (event.isTrusted) scrollIntent = true;
  };
  for (const type of ["wheel", "touchmove"])
    addEventListener(type, mark, { passive: true });
  addEventListener("keydown", (event) => {
    if (["PageDown", "ArrowDown", "End", " "].includes(event.key)) mark(event);
  });
  addEventListener("pointerdown", (event) => {
    if (event.clientX >= document.documentElement.clientWidth) mark(event);
  });
  addEventListener("pageshow", () => {
    lastY = scrollY;
    scrollIntent = false;
  });

  function update(event) {
    const rect = steps.getBoundingClientRect();
    const depth = (innerHeight - rect.top) / rect.height;
    const forward = scrollY > lastY;
    lastY = scrollY;
    if (
      scrollIntent &&
      forward &&
      event?.type === "scroll" &&
      document.visibilityState === "visible"
    )
      for (const threshold of [25, 50, 75, 90])
        if (depth * 100 >= threshold && !reached.has(threshold)) {
          reached.add(threshold);
          reading(threshold);
        }
    let current = 0;
    [...steps.children].forEach((section, index) => {
      if (section.getBoundingClientRect().top <= innerHeight * 0.32)
        current = index;
    });
    links.forEach((link, i) => {
      if (i === current) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }
  update();
  addEventListener("scroll", update, { passive: true });
}
