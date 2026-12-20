import init, { Index } from "./engine.js";
let index;
self.onmessage = async ({ data: { op, args, seq } }) => {
  try {
    let result;
    if (op === "load") {
      await init();
      const { apk, mapping, flags } = args;
      const [bytes, map, csv] = await Promise.all([
        apk.arrayBuffer(),
        mapping?.text(),
        flags?.text(),
      ]);
      index = new Index(new Uint8Array(bytes), map || "", csv || "");
      result = JSON.parse(index.summary());
    } else if (op === "export") {
      result = new Blob([index.export(...args)], { type: "application/json" });
    } else result = JSON.parse(index[op](...args));
    postMessage({ op, result, seq });
  } catch (e) {
    postMessage({ op, error: String(e), seq });
  }
};
