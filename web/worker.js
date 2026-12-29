import init, { Package } from "./engine.js";
let index, bundle, metadata, layoutSent;
const ready = init();
// Serialize loading and reuse the same Wasm allocation until all three reports have been requested.
let queue = Promise.resolve();
self.onmessage = ({ data }) => {
  queue = queue.then(() => run(data));
};
async function run({ op, args, seq }) {
  try {
    await ready;
    let result;
    if (["layout", "load", "inspect"].includes(op)) {
      const { apk, mapping, flags } = args;
      if (!bundle)
        bundle = new Package(new Uint8Array(await apk.arrayBuffer()));
      if (op === "layout") {
        result = JSON.parse(bundle.layout());
        layoutSent = true;
      } else if (op === "inspect") {
        metadata ??= JSON.parse(bundle.inspect());
        result = metadata;
      } else {
        if (!index)
          index = bundle.index(
            (await mapping?.text()) || "",
            (await flags?.text()) || "",
          );
        result = JSON.parse(index.summary());
        result.distribution = JSON.parse(index.distribution());
      }
      if (index && metadata && layoutSent) {
        bundle.free();
        bundle = null;
      }
    } else if (op === "export")
      result = new Blob([index.export(...args)], { type: "application/json" });
    else result = JSON.parse(index[op](...args));
    postMessage({ op, result, seq });
  } catch (e) {
    postMessage({ op, error: String(e), seq });
  }
}
