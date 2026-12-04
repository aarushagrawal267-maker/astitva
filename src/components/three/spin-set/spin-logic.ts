/**
 * 360° SpinSet rules (§5A.6 fallback chain, §6.9 SpinSetViewer): 36–72 turntable photographs, drag
 * or arrow keys to rotate, frames loaded progressively. Pure functions; no WebGL.
 */

/** Frame index (0..n-1) showing the piece at `deg` (frame 0 = front, frames evenly spaced). */
export function frameForAngle(deg: number, frameCount: number): number {
  if (frameCount <= 0) return 0;
  const step = 360 / frameCount;
  const d = ((deg % 360) + 360) % 360;
  return Math.round(d / step) % frameCount;
}

export function angleForFrame(index: number, frameCount: number): number {
  if (frameCount <= 0) return 0;
  return (((index % frameCount) + frameCount) % frameCount) * (360 / frameCount);
}

/** A full-width drag turns 180° (as the 3D viewer), so both feel the same in the hand. */
export function dragToAngle(startDeg: number, dxPx: number, widthPx: number): number {
  if (widthPx <= 0) return startDeg;
  return startDeg + (dxPx / widthPx) * 180;
}

/**
 * Loading order: frame 0 (the poster) first, then the cardinal views, then every other frame by
 * bisection, so a drag at any time lands near a loaded frame.
 */
export function loadOrder(frameCount: number): number[] {
  if (frameCount <= 0) return [];
  const order: number[] = [];
  const seen = new Set<number>();
  const push = (i: number) => {
    const k = ((i % frameCount) + frameCount) % frameCount;
    if (!seen.has(k)) {
      seen.add(k);
      order.push(k);
    }
  };
  push(0);
  for (let step = frameCount / 2; step >= 1; step /= 2) {
    for (let i = 0; i < frameCount; i += step) push(Math.round(i));
  }
  for (let i = 0; i < frameCount; i++) push(i);
  return order;
}

/** Nearest loaded frame to `index` (searching both ways), or `index` when none is loaded yet. */
export function nearestLoaded(index: number, loaded: ReadonlySet<number>, frameCount: number): number {
  if (loaded.has(index) || loaded.size === 0) return index;
  for (let d = 1; d <= frameCount / 2; d++) {
    const a = (index + d) % frameCount;
    const b = (index - d + frameCount) % frameCount;
    if (loaded.has(b)) return b;
    if (loaded.has(a)) return a;
  }
  return index;
}
