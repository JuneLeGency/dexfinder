const version = "dexfinder-__VERSION__";
const assets = ["/", "__ASSETS__"].flat();
self.addEventListener("install", (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      await cache.addAll(
        assets.map((path) => new Request(path, { cache: "reload" })),
      );
    })(),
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
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== "GET") return;
  const path = url.pathname
    .replace(/index\.html$/, "")
    .replace(/^\/(en|zh|ja)$/, "/$1/");
  if (assets.includes(path))
    e.respondWith(
      caches
        .open(version)
        .then(async (cache) => (await cache.match(path)) || fetch(e.request)),
    );
});
