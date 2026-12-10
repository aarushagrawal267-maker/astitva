import { describe, expect, it } from "vitest";
import { getPiece } from "@/content";
import { getRoomHang } from "./hang";

const FOUNDER = ["saraswati-wood-carving", "terracotta-lotus-tile", "standing-bronze-figure", "dhokra-tribal-couple"];

describe("Viewing Room hang: the founder's pieces", () => {
  const { stops } = getRoomHang();
  const stop = (slug: string) => stops.find((s) => s.slug === slug);

  it("hangs all four", () => {
    for (const slug of FOUNDER) expect(stop(slug), slug).toBeDefined();
  });

  it("names no place while the house's workshop region is to be confirmed (no craft region, no GI name)", () => {
    for (const slug of FOUNDER) expect(stop(slug)?.region, slug).toBe("");
  });

  it("scales each to its stated height", () => {
    for (const slug of FOUNDER) {
      const h = getPiece(slug)!.dimensionsCm.h;
      expect(stop(slug)?.heightCm, slug).toBe(h);
      expect(stop(slug)?.heightM, slug).toBeCloseTo(h / 100);
    }
  });
});
