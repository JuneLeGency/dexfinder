const version = "dexfinder-__VERSION__";
const assets = ["/", "__ASSETS__"].flat();
// The VM is optional. Its installation must not block offline APK search or demos.
const cli = assets.filter(
  (path) => path.startsWith("/vm/") && !path.endsWith(".txt"),
);
const core = assets.filter((path) => !cli.includes(path));
const requestFor = (path) => new Request(path, { cache: "reload" });
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches.open(version).then((cache) => cache.addAll(core.map(requestFor))),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("dexfinder-") && key !== version)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
let preparing;
async function cliReady(cache) {
  const paths = new Set(
    (await cache.keys()).map((request) => new URL(request.url).pathname),
  );
  return cli.every((path) => paths.has(path));
}
async function prepare(cache) {
  if (await cliReady(cache)) return;
  if (!preparing)
    preparing = cache.addAll(cli.map(requestFor)).finally(() => {
      preparing = null;
    });
  await preparing;
}
async function tellClients(state) {
  const windows = await self.clients.matchAll({
    type: "window",
    includeUncontrolled: true,
  });
  for (const client of windows) client.postMessage({ cli: state });
}
self.addEventListener("message", (event) => {
  if (event.data !== "prepare-cli" && event.data !== "check-cli") return;
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      if (event.data === "check-cli") {
        event.source?.postMessage({
          cli: (await cliReady(cache))
            ? "ready"
            : preparing
              ? "pending"
              : "core",
        });
        return;
      }
      try {
        await prepare(cache);
        await tellClients("ready");
      } catch {
        await tellClients("failed");
      }
    })(),
  );
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== "GET") return;
  let path = url.pathname
    .replace(/index\.html$/, "")
    .replace(
      /^\/(en|zh|ja)(\/(?:apk-info|apk-hash|apk-signature|dex-count|so-analyzer|16kb-check|apk-size))?$/,
      "$&/",
    );
  if (assets.includes(path + "/")) path += "/";
  if (!assets.includes(path)) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(version);
      const saved = await cache.match(path);
      if (saved) return saved;
      if (cli.includes(path)) {
        try {
          await prepare(cache);
          await tellClients("ready");
          const installed = await cache.match(path);
          if (installed) return installed;
        } catch {
          await tellClients("failed");
        }
      }
      return fetch(e.request);
    })(),
  );
});
