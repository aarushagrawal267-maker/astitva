/**
 * Performance instrumentation for the 3D islands (§5A.6a budgets, §5B.19, §21.2 exit criteria):
 * first interactive frame via performance marks, and frame-time p95 while dragging. The numbers feed
 * the on-page readout in the lab and, later, RUM. Device measurement on a Galaxy A15 is still pending
 * real hardware; desktop numbers are not evidence for that budget.
 */

/** Nearest-rank percentile (p in 0..100) of a list of samples; NaN for an empty list. */
export function percentile(samples: readonly number[], p: number): number {
  if (samples.length === 0) return Number.NaN;
  const sorted = [...samples].sort((a, b) => a - b);
  const rank = Math.ceil((Math.min(100, Math.max(0, p)) / 100) * sorted.length);
  return sorted[Math.max(0, rank - 1)] ?? Number.NaN;
}

export interface FrameStats {
  count: number;
  p50: number;
  p95: number;
  max: number;
  /** Frames slower than 16.7 ms (the 60 Hz budget the turntable spike measures against). */
  over16: number;
}

export function summarize(samples: readonly number[]): FrameStats {
  return {
    count: samples.length,
    p50: percentile(samples, 50),
    p95: percentile(samples, 95),
    max: samples.length ? Math.max(...samples) : Number.NaN,
    over16: samples.filter((s) => s > 16.7).length,
  };
}

/**
 * Records frame-to-frame intervals while an interaction is active. Feed it rAF timestamps (or the
 * render callback time) with `frame(now)`; intervals longer than `gapMs` are treated as a pause (an
 * idle render-on-demand scene), not a slow frame.
 */
export class FrameTimeRecorder {
  private last: number | null = null;
  private active = false;
  readonly samples: number[] = [];

  constructor(private readonly gapMs = 250, private readonly maxSamples = 2000) {}

  start(): void {
    this.active = true;
    this.last = null;
  }

  stop(): void {
    this.active = false;
    this.last = null;
  }

  get isActive(): boolean {
    return this.active;
  }

  frame(now: number): void {
    if (!this.active) return;
    if (this.last !== null) {
      const dt = now - this.last;
      if (dt > 0 && dt < this.gapMs) {
        this.samples.push(dt);
        if (this.samples.length > this.maxSamples) this.samples.shift();
      }
    }
    this.last = now;
  }

  reset(): void {
    this.samples.length = 0;
    this.last = null;
  }

  stats(): FrameStats {
    return summarize(this.samples);
  }
}

/** performance.mark that never throws (older browsers, test environments). */
export function mark(name: string): number {
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  try {
    performance.mark(name);
  } catch {
    /* marks are best effort */
  }
  return now;
}

/** Milliseconds between two marks (or from navigation start when `from` is null). */
export function measure(name: string, from: string | null, to: string): number | null {
  try {
    const m = from ? performance.measure(name, from, to) : performance.measure(name, { end: to });
    return m.duration;
  } catch {
    return null;
  }
}
