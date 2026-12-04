// Minimal static file server for the render harness (temporary; started and stopped by the script).
// Serves only three directories, read-only, on 127.0.0.1.
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".glb": "model/gltf-binary",
  ".wasm": "application/wasm",
  ".json": "application/json",
};

/** mounts: { "/three/": "/abs/node_modules/three/", … } */
export function startServer(mounts, port) {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      const pathname = decodeURIComponent(url.pathname);
      const prefix = Object.keys(mounts).find((p) => pathname.startsWith(p));
      if (!prefix) { res.writeHead(404).end(); return; }
      const base = mounts[prefix];
      const file = path.resolve(base, "." + pathname.slice(prefix.length - 1));
      if (!file.startsWith(path.resolve(base))) { res.writeHead(403).end(); return; }
      const body = await readFile(file);
      res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => resolve({ port, close: () => new Promise((r) => server.close(() => r())) }));
  });
}

/** Find a free port in [from, to]. */
export async function startOnFreePort(mounts, from = 4400, to = 4499) {
  for (let p = from; p <= to; p++) {
    try { return await startServer(mounts, p); } catch { /* in use */ }
  }
  throw new Error(`No free port in ${from}-${to}`);
}
