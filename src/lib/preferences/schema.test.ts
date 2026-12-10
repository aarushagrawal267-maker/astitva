import { describe, expect, it } from "vitest";
import { DEFAULT_PREFERENCES, parsePreferences } from "./schema";

describe("parsePreferences", () => {
  it("returns the defaults for garbage", () => {
    for (const raw of [undefined, null, "", "not json", "[1,2]", 42, [], "null"]) {
      expect(parsePreferences(raw)).toEqual(DEFAULT_PREFERENCES);
    }
  });

  it("keeps valid fields and resets invalid ones field by field", () => {
    const raw = JSON.stringify({ motion: "calm", films: "loud", threeD: "ask", captions: 1, captionSize: "l", extra: "x" });
    expect(parsePreferences(raw)).toEqual({ ...DEFAULT_PREFERENCES, motion: "calm", threeD: "ask", captionSize: "l" });
  });

  it("accepts an object and never returns extra or inherited keys", () => {
    const parsed = parsePreferences({ shortcuts: "off", toString: "x" });
    expect(parsed).toEqual({ ...DEFAULT_PREFERENCES, shortcuts: "off" });
    expect(Object.keys(parsed).sort()).toEqual(Object.keys(DEFAULT_PREFERENCES).sort());
  });
});
