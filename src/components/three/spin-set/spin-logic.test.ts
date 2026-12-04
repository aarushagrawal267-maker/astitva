import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { formatDimension, formatProgress, formatSize } from "../shared/format";
import { kelvinToLinearRgb } from "../shared/house-light";
import { FrameTimeRecorder, percentile } from "../shared/perf";
import { VENDOR_3D } from "../shared/vendor";
import { angleForFrame, dragToAngle, frameForAngle, loadOrder, nearestLoaded } from "./spin-logic";

describe("SpinSet", () => {
  it("maps angles to frames", () => {
    expect(frameForAngle(0, 36)).toBe(0);
    expect(frameForAngle(10, 36)).toBe(1);
    expect(frameForAngle(-10, 36)).toBe(35);
    expect(frameForAngle(355, 36)).toBe(0);
    expect(angleForFrame(9, 36)).toBe(90);
    expect(dragToAngle(0, 200, 400)).toBe(90);
  });
  it("loads the front first, then by bisection, every frame once", () => {
    const order = loadOrder(36);
    expect(order[0]).toBe(0);
    expect(order[1]).toBe(18);
    expect(new Set(order).size).toBe(36);
  });
  it("shows the nearest loaded frame", () => {
    expect(nearestLoaded(5, new Set([0, 18]), 36)).toBe(0);
    expect(nearestLoaded(14, new Set([0, 18]), 36)).toBe(18);
  });
});

describe("shared helpers", () => {
  it("formats sizes and progress in real bytes, never percentages", () => {
    expect(formatSize(2_400_000)).toBe("2.4 MB");
    expect(formatSize(332_756)).toBe("0.3 MB");
    expect(formatSize(64_000)).toBe("64 KB");
    expect(formatProgress(1_600_000, 2_400_000)).toBe("1.6 of 2.4 MB");
    expect(formatProgress(3_000_000, 2_400_000)).toBe("2.4 of 2.4 MB");
    expect(formatDimension("H", 161)).toBe("H 16 cm · 6.3 in");
  });
  it("p95 and frame recording ignore idle gaps", () => {
    expect(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20], 95)).toBe(19);
    const r = new FrameTimeRecorder();
    r.start();
    [0, 16, 33, 50, 1000, 1016].forEach((t) => r.frame(t));
    expect(r.stats().count).toBe(4);
    expect(r.stats().max).toBe(17);
  });
  it("colour temperature: warm light is red-heavy, daylight near neutral", () => {
    const [r, , b] = kelvinToLinearRgb(1900);
    expect(r).toBe(1);
    expect(b).toBeLessThan(0.1);
    const d = kelvinToLinearRgb(6500);
    expect(Math.min(...d)).toBeGreaterThan(0.9);
  });
  it("decoder paths match the copied, version-pinned files", () => {
    const versions = JSON.parse(readFileSync(path.resolve("public/vendor/3d/versions.json"), "utf8")) as { three: string; meshoptimizer: string; paths: Record<string, string> };
    expect(versions.three).toBe(VENDOR_3D.three);
    expect(versions.meshoptimizer).toBe(VENDOR_3D.meshoptimizer);
    expect(versions.paths).toEqual({ draco: VENDOR_3D.draco, basis: VENDOR_3D.basis, meshopt: VENDOR_3D.meshopt });
  });
});
