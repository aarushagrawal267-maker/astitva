import sharp from "sharp";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
const root = process.argv[2];
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const rows = [];
for (const p of walk(root)) {
  if (!/\.(webp|avif|png|jpe?g)$/i.test(p)) continue;
  try { const m = await sharp(p).metadata(); rows.push([statSync(p).size, m.width, m.height, m.format, p.replace(root, "")]); } catch (e) { rows.push([statSync(p).size, 0, 0, "err", p]); }
}
rows.sort((a, b) => b[0] - a[0]);
for (const r of rows) console.log(r.join("\t"));
