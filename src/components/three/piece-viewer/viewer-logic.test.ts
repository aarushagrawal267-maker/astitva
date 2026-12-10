import { describe, expect, it } from "vitest";
import { arAvailable, detectArPlatform, sceneViewerIntent } from "./ar";
import {
  angleLabel,
  arLine,
  cameraOrbit,
  clampYaw,
  clampZoom,
  dragDegrees,
  honestyLabel,
  lockAxis,
  orbitLimits,
  slowTurnAllowed,
  slowTurnYaw,
  SLOW_TURN,
  stageFraming,
} from "./viewer-logic";

describe("orbit limits from displayType (§5A.2.2a)", () => {
  it("never views from beneath (≤ 88°)", () => {
    expect(orbitLimits("FIGURE", false)).toEqual({ minPolarDeg: 65, maxPolarDeg: 88, defaultPolarDeg: 80 });
    expect(orbitLimits("VESSEL", false).minPolarDeg).toBe(40);
    expect(orbitLimits("FLAT", false)).toMatchObject({ minPolarDeg: 10, maxPolarDeg: 80, defaultPolarDeg: 35 });
    expect(orbitLimits("FIGURE", true)).toEqual({ minPolarDeg: 80, maxPolarDeg: 88, defaultPolarDeg: 86 });
  });
});

describe("stage framing", () => {
  const f = stageFraming({ pieceHeightM: 0.161, pieceRadiusM: 0.07, standTopM: 0.085, standDiameterM: 0.26, aspect: 0.8, polarDeg: 72 });
  it("keeps the whole stand in the 4:5 frame", () => {
    const halfW = f.radiusM * Math.tan(((f.fovDeg / 2) * Math.PI) / 180) * 0.8;
    expect(halfW * 2).toBeGreaterThan(0.26);
    expect(f.targetY).toBeGreaterThan(0.085);
    expect(f.targetY).toBeLessThan(0.085 + 0.161);
  });
  it("formats model-viewer values", () => {
    expect(cameraOrbit(0, 72, 0.9)).toBe("0deg 72deg 0.9m");
  });
});

describe("turning", () => {
  it("locks the axis after 8 px; within 30° of horizontal turns", () => {
    expect(lockAxis(5, 2)).toBeNull();
    expect(lockAxis(10, 3)).toBe("turn");
    expect(lockAxis(3, 10)).toBe("scroll");
    expect(lockAxis(10, 10)).toBe("scroll");
  });
  it("a full-width drag turns 180°; sacred figures 0.6×", () => {
    expect(dragDegrees(400, 400, false)).toBe(180);
    expect(dragDegrees(400, 400, true)).toBeCloseTo(108);
  });
  it("sacred figures without allowFullRotation stay within ±90°", () => {
    expect(clampYaw(150, true, false)).toBe(90);
    expect(clampYaw(150, true, true)).toBe(150);
    expect(clampYaw(150, false, false)).toBe(150);
  });
  it("angle labels", () => {
    expect(angleLabel(0)).toBe("Front");
    expect(angleLabel(360)).toBe("Front");
    expect(angleLabel(90)).toBe("Left");
    expect(angleLabel(-90)).toBe("Right");
    expect(angleLabel(45)).toBe("45°, between Front and Left");
  });
  it("zoom stays 1.0–2.0× and within the per-model limit", () => {
    expect(clampZoom(3)).toBe(2);
    expect(clampZoom(0.5)).toBe(1);
    expect(clampZoom(1.8, 1.5)).toBe(1.5);
  });
});

describe("slow turn (§5B.7, §4.11)", () => {
  const ok = { motion: "full" as const, isSacred: false, saveData: false, alreadyRan: false, interacted: false };
  it("runs once, never under Calm, Save-Data, for sacred figures or after interaction", () => {
    expect(slowTurnAllowed(ok)).toBe(true);
    expect(slowTurnAllowed({ ...ok, motion: "lite" })).toBe(true);
    expect(slowTurnAllowed({ ...ok, motion: "reduced" })).toBe(false);
    expect(slowTurnAllowed({ ...ok, saveData: true })).toBe(false);
    expect(slowTurnAllowed({ ...ok, isSacred: true })).toBe(false);
    expect(slowTurnAllowed({ ...ok, alreadyRan: true })).toBe(false);
    expect(slowTurnAllowed({ ...ok, interacted: true })).toBe(false);
  });
  it("turns at 11°/s for one revolution, then stops", () => {
    expect(SLOW_TURN.delayMs).toBe(3000);
    expect(slowTurnYaw(0, 1000)).toBeCloseTo(11);
    expect(slowTurnYaw(0, SLOW_TURN.revolutionMs - 1)).toBeLessThan(360);
    expect(slowTurnYaw(0, SLOW_TURN.revolutionMs)).toBeNull();
  });
});

describe("honesty and AR text", () => {
  it("labels are fixed strings", () => {
    expect(honestyLabel("representative")).toBe("Representative 3D model of this design — your piece is made by hand and will differ");
    expect(honestyLabel("exact-scan", "4 Dec 2026")).toBe("3D scan of this exact piece · scanned 4 Dec 2026");
    expect(honestyLabel("impression")).toBe("3D impression from photograph — not a scan of the piece");
    expect(arLine({ heightCm: 16.1, placement: "floor", isSacred: false })).toBe("Placed at its true size — 16 cm tall. Colours may differ in daylight.");
    expect(arLine({ heightCm: 40, placement: "floor", isSacred: true })).toBe("Best seen on a raised table or shelf");
    expect(arLine({ heightCm: 60, placement: "wall", isSacred: false })).toBe("Hung at its true size on your wall.");
  });
  it("AR shows only where supported and QA-passed", () => {
    const record = { androidPassed: true, iosPassed: false, placement: "floor" as const };
    expect(arAvailable("android", record, false)).toBe(true);
    expect(arAvailable("ios", record, true)).toBe(false);
    expect(arAvailable("ios", { ...record, iosPassed: true }, false)).toBe(false);
    expect(arAvailable("desktop", record, true)).toBe(false);
    expect(arAvailable("android", undefined, false)).toBe(false);
    expect(detectArPlatform({ userAgent: "Mozilla/5.0 (Linux; Android 14; SM-A155F)", maxTouchPoints: 5, quickLook: false, coarsePointer: true })).toBe("android");
    expect(detectArPlatform({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)", maxTouchPoints: 5, quickLook: true, coarsePointer: true })).toBe("ios");
    expect(detectArPlatform({ userAgent: "Mozilla/5.0 (X11; Linux x86_64)", maxTouchPoints: 0, quickLook: false, coarsePointer: false })).toBe("desktop");
  });
  it("Scene Viewer intent is AR-only and not resizable", () => {
    const url = sceneViewerIntent({ fileUrl: "https://cdn.example/piece.glb", fallbackUrl: "https://example/piece/x", title: "Vase", placement: "floor" });
    expect(url).toContain("mode=ar_only");
    expect(url).toContain("resizable=false");
    expect(url).toContain("S.browser_fallback_url=https%3A%2F%2Fexample%2Fpiece%2Fx");
  });
});
