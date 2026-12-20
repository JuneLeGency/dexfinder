// No host networking, persistent disk or APK execution. Only run our fixed CLI.
import { createKernel } from "./vm/web.mjs";
self.onmessage = async ({ data: { file, previous } }) => {
  let vm;
  try {
    if (typeof WebAssembly.Suspending !== "function")
      throw Error("此浏览器缺少 JSPI，请使用新版 Chrome 或 Edge 运行 CLI。");
    const resp = await fetch("./vm/dexfinder.bin");
    if (!resp.ok) throw Error("CLI 未缓存，请联网重试");
    const files = {
      dexfinder: new Uint8Array(await resp.arrayBuffer()),
      "new.apk": new Uint8Array(await file.arrayBuffer()),
    };
    if (previous)
      files["old.apk"] = new Uint8Array(await previous.arrayBuffer());
    vm = await createKernel({
      memoryMiB: 512,
      mounts: { "/mnt/input": files },
    });
    const run = async (cmd, ...args) => {
      const result = await vm.exec(cmd, args, {
        user: "root",
        env: { GOMAXPROCS: "1", GOMEMLIMIT: "320MiB" },
      });
      if (result.exitCode !== 0)
        throw Error(result.stderr.slice(-500) || "CLI 无法完成分析");
      return result.stdout;
    };
    await run("cp", "/mnt/input/dexfinder", "/tmp/df");
    await run("chmod", "755", "/tmp/df");
    const stdout = await run(
      "/tmp/df",
      "--dex-file",
      "/mnt/input/new.apk",
      ...(previous ? ["--diff", "/mnt/input/old.apk"] : ["--stats"]),
    );
    postMessage({ stdout });
  } catch (e) {
    postMessage({ error: String(e) });
  } finally {
    vm?.stop();
  }
};
