import { describe, expect, it } from "vitest";
import { parseMotion, parsePreference, parseSessionChoice, resolve3DCapability, type CapabilitySignals } from "./capability";

const gpu = { maxTextureSize: 16384, compressed: { astc: false, bc7: true, etc2: false }, renderer: "ANGLE (NVIDIA GeForce RTX)" };
const base: CapabilitySignals = { webgl2: true, saveData: false, preference: "load", gpu, mobile: false, ios: false, devicePixelRatio: 2, effectiveType: "4g", deviceMemory: 8 };
const resolve = (s: Partial<CapabilitySignals>) => resolve3DCapability({ ...base, ...s });

describe("resolve3DCapability (§5A.6a, §6.9, §6.14)", () => {
  it("desktop with WebGL 2 and plenty of memory is full T3 at DPR ≤ 2, 400 MB, prefetch allowed", () => {
    const c = resolve({ devicePixelRatio: 3 });
    expect(c).toMatchObject({ tier: "full", renderTier: "T3", gate: "load", dpr: 2, gpuMemoryBudgetMb: 400, maxTextureSize: 2048, canPrefetch: true });
  });

  it("phones on the full tier are T2 at DPR 1.75 and 250 MB; iOS defaults to T2", () => {
    expect(resolve({ mobile: true, devicePixelRatio: 3 })).toMatchObject({ tier: "full", renderTier: "T2", dpr: 1.75, gpuMemoryBudgetMb: 250 });
    expect(resolve({ ios: true, deviceMemory: undefined, effectiveType: undefined })).toMatchObject({ tier: "full", renderTier: "T2", canPrefetch: false });
  });

  it("no WebGL 2 is fallback with no opt-in", () => {
    expect(resolve({ webgl2: false })).toMatchObject({ tier: "fallback", gate: "none", reasons: ["no-webgl"], tierOnOptIn: "fallback" });
    // Even an earlier opt-in cannot conjure WebGL.
    expect(resolve({ webgl2: false, sessionChoice: "opt-in" }).gate).toBe("none");
  });

  it("deviceMemory below 2 falls back by default, with an opt-in to the lite tier", () => {
    const c = resolve({ deviceMemory: 1 });
    expect(c).toMatchObject({ tier: "fallback", gate: "ask", tierOnOptIn: "lite", renderTier: "T0" });
    expect(c.reasons[0]).toBe("memory");
    expect(resolve({ deviceMemory: 1, sessionChoice: "opt-in" })).toMatchObject({ tier: "lite", gate: "load", renderTier: "T1", dpr: 1.5 });
  });

  it("deviceMemory exactly 2 is lite (T1, DPR 1.5, 1024 px, 120 MB)", () => {
    expect(resolve({ deviceMemory: 2 })).toMatchObject({ tier: "lite", renderTier: "T1", dpr: 1.5, maxTextureSize: 1024, gpuMemoryBudgetMb: 120, liteModel: true, gate: "load" });
  });

  it("Save-Data and 2G ask first; 3G is lite", () => {
    expect(resolve({ saveData: true })).toMatchObject({ tier: "fallback", gate: "ask", tierOnOptIn: "lite" });
    expect(resolve({ effectiveType: "2g" }).reasons).toContain("slow-connection");
    expect(resolve({ effectiveType: "slow-2g" }).gate).toBe("ask");
    expect(resolve({ effectiveType: "3g" })).toMatchObject({ tier: "lite", gate: "load", canPrefetch: false });
  });

  it("weak or software GPUs and missing compressed-texture support step down to lite", () => {
    expect(resolve({ gpu: { ...gpu, renderer: "Google SwiftShader" } }).reasons).toContain("weak-gpu");
    expect(resolve({ gpu: { ...gpu, renderer: "Mali-T720" } }).tier).toBe("lite");
    expect(resolve({ gpu: { ...gpu, compressed: { astc: false, bc7: false, etc2: false } } })).toMatchObject({ tier: "lite", maxTextureSize: 1024 });
  });

  it("the Viewing preferences 3D setting gates without changing the device tier", () => {
    expect(resolve({ preference: "ask" })).toMatchObject({ tier: "full", gate: "ask" });
    expect(resolve({ preference: "photographs" }).reasons).toContain("preference");
    expect(resolve({ preference: "ask", sessionChoice: "opt-in" }).gate).toBe("load");
  });

  it("this visit's opt-out is respected across pages", () => {
    expect(resolve({ sessionChoice: "opt-out" })).toMatchObject({ gate: "ask", reasons: ["session-opt-out"] });
  });

  it("parsers accept only known values", () => {
    expect(parsePreference("photographs")).toBe("photographs");
    expect(parsePreference("bogus")).toBe("load");
    expect(parseSessionChoice("opt-in")).toBe("opt-in");
    expect(parseSessionChoice("yes")).toBeUndefined();
    expect(parseMotion("reduced")).toBe("reduced");
    expect(parseMotion(null)).toBe("full");
  });
});
