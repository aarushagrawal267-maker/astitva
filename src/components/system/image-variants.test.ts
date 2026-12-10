import { describe, expect, it } from "vitest";
import { imageSrcSet } from "./image-variants";

describe("imageSrcSet", () => {
  it("lists hero-800 for a demonstration hero, with or without a base path", () => {
    expect(imageSrcSet("/demo/images/dhokra-lamp/hero.webp")).toBe(
      "/demo/images/dhokra-lamp/hero-800.webp 800w, /demo/images/dhokra-lamp/hero.webp 1600w",
    );
    expect(imageSrcSet("/astitva/demo/images/bidriware/hero.webp")).toBe(
      "/astitva/demo/images/bidriware/hero-800.webp 800w, /astitva/demo/images/bidriware/hero.webp 1600w",
    );
  });

  it("returns null where no smaller variant is known", () => {
    for (const src of [null, undefined, "", "/demo/images/x/hero-800.webp", "/demo/images/x/detail-1.webp", "/products/p/hero.webp"]) {
      expect(imageSrcSet(src)).toBeNull();
    }
  });
});
