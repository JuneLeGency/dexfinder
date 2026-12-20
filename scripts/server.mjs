import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { extname } from "node:path";
const headers = Object.fromEntries(
  readFileSync("dist/_headers", "utf8")
    .split("/sw.js")[0]
    .split("\n")
    .filter((l) => l.startsWith("  "))
    .map((l) =>
      l
        .trim()
        .split(/: (.*)/)
        .slice(0, 2),
    ),
);
export function serve(port = 0) {
  return createServer((req, res) => {
    const path = req.url.split("?")[0];
    const file = path.endsWith("/") ? path + "index.html" : path;
    try {
      if (!/^\/[a-zA-Z_0-9./-]+$/.test(file) || file.includes(".."))
        throw Error();
      const body = readFileSync("dist" + file);
      const mime = {
        ".mjs": "text/javascript",
        ".js": "text/javascript",
        ".css": "text/css",
        ".svg": "image/svg+xml",
        ".wasm": "application/wasm",
        ".html": "text/html; charset=utf-8",
        ".txt": "text/plain; charset=utf-8",
        ".webmanifest": "application/manifest+json",
      };
      res.writeHead(200, {
        "Content-Type": mime[extname(file)] || "application/octet-stream",
        ...headers,
      });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  }).listen(port, "127.0.0.1");
}
if (process.argv[1]?.endsWith("server.mjs")) serve(4173);
