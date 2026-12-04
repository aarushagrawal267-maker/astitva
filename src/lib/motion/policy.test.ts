import { describe, expect, it } from "vitest";
import { allowsAtmosphere, cssEasing, distance, durationMs, readMotionPolicy, transitionFor } from "./policy";

const root = (value: string | null) => ({ getAttribute: () => value });

describe("motion policy (§5.9, §6.8)", () => {
  it("reads html[data-motion], defaulting to full", () => {
    expect(readMotionPolicy(root("reduced"))).toBe("reduced");
    expect(readMotionPolicy(root("lite"))).toBe("lite");
    expect(readMotionPolicy(root("bogus"))).toBe("full");
    expect(readMotionPolicy(null)).toBe("full");
  });

  it("uses token durations, interpolating distance-scaled tokens", () => {
    expect(durationMs("ui", "full")).toBe(240);
    expect(durationMs("camera", "full")).toBe(1000);
    expect(durationMs("camera", "full", { t: 1 })).toBe(1400);
    expect(durationMs("atlas-move", "lite", { t: 0.5 })).toBe(730);
    expect(durationMs("camera", "full", { t: 9 })).toBe(1400);
  });

  it("reduced (Calm or the OS setting) resolves every duration to a 120 ms fade or a swap", () => {
    expect(durationMs("cinematic", "reduced")).toBe(120);
    expect(durationMs("camera", "reduced", { swap: true })).toBe(0);
    expect(distance(16, "reduced")).toBe(0);
    expect(distance(16, "full")).toBe(16);
    expect(transitionFor("sheet", "reduced")).toEqual({ duration: 0.12, ease: [0, 0, 1, 1] });
  });

  it("returns Motion-ready transitions and CSS easings", () => {
    expect(transitionFor("morph", "full")).toEqual({ duration: 0.36, ease: [0.32, 0.08, 0.12, 1] });
    expect(cssEasing("exit")).toBe("cubic-bezier(0.55, 0, 1, 0.45)");
  });

  it("allows atmosphere only under full", () => {
    expect(allowsAtmosphere("full")).toBe(true);
    expect(allowsAtmosphere("lite")).toBe(false);
    expect(allowsAtmosphere("reduced")).toBe(false);
  });
});
