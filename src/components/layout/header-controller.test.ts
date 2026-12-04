import { describe, expect, it } from "vitest";
import { nextHeaderState } from "./header-controller";

const base = { current: "full" as const, beyond: true, downRun: 0, direction: "down" as const, canHide: true };

describe("nextHeaderState", () => {
  it("is full above the hero / 120 px", () => expect(nextHeaderState({ ...base, beyond: false })).toBe("full"));
  it("becomes the lintel past the threshold", () => expect(nextHeaderState(base)).toBe("lintel"));
  it("hides after 120 px of down-scroll", () => expect(nextHeaderState({ ...base, downRun: 120 })).toBe("hidden"));
  it("returns on scroll up", () => expect(nextHeaderState({ ...base, current: "hidden", direction: "up" })).toBe("lintel"));
  it("never hides when hiding is not allowed (Calm, menu, focus)", () =>
    expect(nextHeaderState({ ...base, downRun: 500, canHide: false })).toBe("lintel"));
});
