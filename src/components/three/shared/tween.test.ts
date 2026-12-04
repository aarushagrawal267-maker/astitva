import { describe, expect, it } from "vitest";
import {
  arcControlPoint,
  CAMERA_RULES,
  clampCameraPosition,
  cubicBezier,
  dampSpring,
  distance,
  inertiaDistanceDeg,
  lerp3,
  planCameraMove,
  quadratic,
  sampleTravel,
  shortestDeltaDeg,
  travelDurationMs,
  type CameraPose,
} from "./tween";

const pose = (position: [number, number, number], target: [number, number, number], fov = 30): CameraPose => ({ position, target, fov });

describe("easing", () => {
  it("cubicBezier matches the endpoints and is monotonic for the house curves", () => {
    const e = cubicBezier(0.65, 0, 0.35, 1);
    expect(e(0)).toBe(0);
    expect(e(1)).toBe(1);
    expect(e(0.5)).toBeCloseTo(0.5, 3);
    let prev = 0;
    for (let t = 0.01; t <= 1; t += 0.01) {
      const v = e(t);
      expect(v).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = v;
    }
    expect(cubicBezier(0, 0, 1, 1)(0.3)).toBeCloseTo(0.3, 4);
  });
});

describe("camera moves (§5B.8)", () => {
  const chowki = pose([0, 1.15, 0.6], [0, 0.43, -1.6], 9);
  const nearby = pose([0.6, 1.15, 0.5], [1.6, 0.4, -1.45], 9);

  it("adjacent stops travel on the camera token, 1000–1400 ms by distance", () => {
    expect(travelDurationMs(0.2, "full")).toBe(1000);
    expect(travelDurationMs(4, "full")).toBe(1400);
    expect(travelDurationMs(2.25, "full")).toBe(1200);
    const plan = planCameraMove(chowki, nearby, { policy: "full", indexJump: 1 });
    expect(plan.kind).toBe("travel");
    if (plan.kind === "travel") {
      expect(plan.durationMs).toBeGreaterThanOrEqual(1000);
      expect(plan.durationMs).toBeLessThanOrEqual(1400);
    }
  });

  it("the arc passes through a point 0.3 m back from the chord midpoint", () => {
    const from = pose([-1, 1.2, 0], [-1, 0.5, -2]);
    const to = pose([1, 1.2, 0], [1, 0.5, -2]);
    const c = arcControlPoint(from, to);
    const mid = quadratic(from.position, c, to.position, 0.5);
    const chordMid = lerp3(from.position, to.position, 0.5);
    expect(distance(mid, chordMid)).toBeCloseTo(CAMERA_RULES.arcBackM, 6);
    // "Back" is away from the scene (+z here, the cameras look toward -z).
    expect(mid[2]).toBeGreaterThan(chordMid[2]);
  });

  it("sampleTravel starts and ends exactly on the stops", () => {
    const plan = planCameraMove(chowki, nearby, { policy: "full", indexJump: 1 });
    if (plan.kind !== "travel") throw new Error("expected travel");
    expect(sampleTravel(chowki, nearby, plan, 0)).toEqual({ position: chowki.position, target: chowki.target, fov: chowki.fov });
    const end = sampleTravel(chowki, nearby, plan, 1);
    expect(distance(end.position, nearby.position)).toBeLessThan(1e-9);
    expect(end.fov).toBeCloseTo(nearby.fov);
  });

  it("jumps of three or more anchors dissolve (400 ms) with a 0.2 m settle", () => {
    const plan = planCameraMove(chowki, nearby, { policy: "full", indexJump: 3 });
    expect(plan.kind).toBe("dissolve");
    if (plan.kind === "dissolve") {
      expect(plan.durationMs).toBe(400);
      expect(plan.settle).not.toBeNull();
      expect(distance(plan.settle?.from ?? [0, 0, 0], nearby.position)).toBeCloseTo(0.2, 6);
    }
  });

  it("travel faster than 1.2 m/s or 45°/s becomes a dissolve", () => {
    const far = pose([0, 1.15, 4.2], [0, 1, -1.7], 44);
    const back = pose([2.4, 1.35, -2.6], [2.45, 1.2, -3.55], 20);
    expect(planCameraMove(far, back, { policy: "full", indexJump: 1 }).kind).toBe("dissolve");
    const turnOnly = pose([0, 1.15, 0.6], [3, 0.43, 0.6]);
    expect(planCameraMove(chowki, turnOnly, { policy: "full", indexJump: 1 }).kind).toBe("dissolve");
  });

  it("under Calm every move is a 120 ms dissolve with no settle", () => {
    expect(planCameraMove(chowki, nearby, { policy: "reduced", indexJump: 1 })).toEqual({ kind: "dissolve", durationMs: 120, settle: null });
    expect(planCameraMove(chowki, nearby, { policy: "reduced", indexJump: 5 })).toEqual({ kind: "dissolve", durationMs: 120, settle: null });
  });

  it("an identical pose is a cut", () => {
    expect(planCameraMove(chowki, chowki, { policy: "full", indexJump: 1 }).kind).toBe("cut");
  });
});

describe("camera limits", () => {
  const room = { min: [-3.2, 0, -3.4] as const, max: [3.2, 3.6, 0] as const };
  const hall = { min: [-4.4, 0, 0.45] as const, max: [4.4, 3.6, 5.65] as const };

  it("keeps the camera 1.0–2.10 m high and 0.35 m from surfaces", () => {
    expect(clampCameraPosition([0, 0.5, -1], [room])[1]).toBe(1.0);
    expect(clampCameraPosition([0, 2.8, -1], [room])[1]).toBe(2.1);
    const p = clampCameraPosition([3.19, 1.2, -3.39], [room]);
    expect(p[0]).toBeCloseTo(2.85);
    expect(p[2]).toBeCloseTo(-3.05);
  });

  it("chooses the nearest volume of the union", () => {
    const p = clampCameraPosition([0, 1.2, 0.3], [room, hall]);
    // The room's front clearance (z ≤ -0.35) is 0.65 m away; the hall's (z ≥ 0.8) 0.5 m: the hall wins.
    expect(p[2]).toBeCloseTo(0.8);
    expect(clampCameraPosition([0, 1.2, 0.1], [room, hall])[2]).toBeCloseTo(-0.35);
  });
});

describe("springs and turning", () => {
  it("a critically damped spring settles on the target without overshoot", () => {
    let x = 0;
    let v = 0;
    let max = 0;
    for (let i = 0; i < 240; i++) {
      [x, v] = dampSpring(x, v, 1, 12, 1 / 60);
      max = Math.max(max, x);
    }
    expect(x).toBeCloseTo(1, 3);
    expect(max).toBeLessThanOrEqual(1 + 1e-6);
  });

  it("inertia is a 280 ms glide capped at a quarter turn, none under Calm or for sacred figures", () => {
    expect(inertiaDistanceDeg(100, { enabled: true })).toBeCloseTo(28);
    expect(inertiaDistanceDeg(2000, { enabled: true })).toBe(90);
    expect(inertiaDistanceDeg(-2000, { enabled: true })).toBe(-90);
    expect(inertiaDistanceDeg(500, { enabled: false })).toBe(0);
  });

  it("shortest rotation", () => {
    expect(shortestDeltaDeg(350, 10)).toBe(20);
    expect(shortestDeltaDeg(10, 350)).toBe(-20);
    expect(shortestDeltaDeg(-720 + 45, 0)).toBe(-45);
  });
});
