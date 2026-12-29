import init, { FileHasher } from "./engine.js";
self.onmessage = async ({ data: file }) => {
  try {
    await init();
    const h = new FileHasher(),
      chunk = 2 * 1024 * 1024;
    for (let off = 0; off < file.size; off += chunk) {
      const end = Math.min(off + chunk, file.size);
      h.update(new Uint8Array(await file.slice(off, end).arrayBuffer()));
      postMessage({ progress: Math.floor((end / file.size) * 100) });
    }
    postMessage({ result: JSON.parse(h.finish()) });
  } catch {
    postMessage({ error: true });
  }
};
