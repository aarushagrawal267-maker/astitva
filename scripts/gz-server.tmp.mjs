// TEMP: static server for out/ under /astitva with gzip for text (emulates GitHub Pages compression).
import http from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join, extname } from "node:path";
const ROOT = "/home/user/astitva/out";
const T = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".txt": "text/plain", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".avif": "image/avif", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".glb": "model/gltf-binary", ".wasm": "application/wasm" };
const cache = new Map();
http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]);
  if (!p.startsWith("/astitva")) { res.writeHead(404); return res.end(); }
  p = p.slice("/astitva".length) || "/";
  if (p.startsWith("/__exp/")) { const b = readFileSync("/tmp/claude-0/-home-user-astitva/0b0a9122-2acd-5cd6-b743-ba52a603cce4/scratchpad/" + p.slice(7)); res.writeHead(200, { "content-type": "image/webp", "content-length": b.length }); return res.end(b); }
  let f = join(ROOT, p);
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, "index.html");
  if (!existsSync(f)) { res.writeHead(404); return res.end(); }
  const type = T[extname(f)] ?? "application/octet-stream";
  let body = readFileSync(f);
  const h = { "content-type": type };
  if (/text|javascript|json|svg|wasm/.test(type) && /gzip/.test(req.headers["accept-encoding"] ?? "")) {
    if (!cache.has(f)) cache.set(f, gzipSync(body, { level: 6 }));
    body = cache.get(f); h["content-encoding"] = "gzip";
  }
  h["content-length"] = body.length;
  res.writeHead(200, h); res.end(body);
}).listen(3601, () => console.log("gz on 3601"));
