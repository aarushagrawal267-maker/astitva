/**
 * Text for 3D loading and dimensions (§4.11 styling: real bytes, no percentage; §5A.2.1 dimensions in
 * cm and in). Decimal megabytes (1 MB = 1,000,000 bytes), as file sizes are shown on download pages.
 */

const MB = 1_000_000;
const KB = 1_000;

/** "2.4 MB", "640 KB". */
export function formatSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "";
  if (bytes >= 100 * KB) return `${trim(bytes / MB, bytes >= 10 * MB ? 0 : 1)} MB`;
  return `${Math.max(1, Math.round(bytes / KB))} KB`;
}

/** "1.6 of 2.4 MB" (the unit of the total; loaded never exceeds total). */
export function formatProgress(loaded: number, total: number): string {
  const l = Math.min(Math.max(0, loaded), total);
  if (total >= 100 * KB) {
    const digits = total >= 10 * MB ? 0 : 1;
    return `${trim(l / MB, digits)} of ${trim(total / MB, digits)} MB`;
  }
  return `${Math.round(l / KB)} of ${Math.max(1, Math.round(total / KB))} KB`;
}

function trim(n: number, digits: number): string {
  return n.toFixed(digits);
}

/** "16 cm" (whole centimetres below 100, one decimal for small pieces under 10 cm). */
export function formatCm(mm: number): string {
  const cm = mm / 10;
  return `${cm < 10 ? trim(cm, 1).replace(/\.0$/, "") : Math.round(cm)} cm`;
}

/** "6.3 in" */
export function formatIn(mm: number): string {
  return `${trim(mm / 25.4, 1)} in`;
}

/** "H 16 cm · 6.3 in" */
export function formatDimension(label: "H" | "W" | "D", mm: number): string {
  return `${label} ${formatCm(mm)} · ${formatIn(mm)}`;
}

/** "16 × 14 × 14 cm (6.3 × 5.5 × 5.5 in)", height first as on the piece label. */
export function formatDimensions(d: { heightMm: number; widthMm: number; depthMm: number }): string {
  const cm = [d.heightMm, d.widthMm, d.depthMm].map((v) => formatCm(v).replace(" cm", ""));
  const inch = [d.heightMm, d.widthMm, d.depthMm].map((v) => trim(v / 25.4, 1));
  return `${cm.join(" × ")} cm (${inch.join(" × ")} in)`;
}
