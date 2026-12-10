import { describe, expect, it } from "vitest";
import { formatPublicCode, parseCreationSerial, parsePublicCode } from "@/lib/ids";
import { demoCertificate, demoCertificateCodes, demoSerial, demoStatusCertificates, getCategories, getCategory, getCraft, getCrafts, getMaker, getMakers, getPiece, getPieces, searchAll, viewingRoomHang } from "./index";

const allCodes = [...demoCertificateCodes, ...demoStatusCertificates.map((c) => c.code)];

describe("demo certificate codes", () => {
  it("every demo code validates with src/lib/ids and is stored in display form", () => {
    expect(allCodes.length).toBeGreaterThanOrEqual(8);
    for (const code of allCodes) {
      const parsed = parsePublicCode(code);
      expect(parsed.ok, code).toBe(true);
      if (parsed.ok) expect(formatPublicCode(parsed.code)).toBe(code);
    }
    expect(new Set(allCodes).size).toBe(allCodes.length);
  });

  it("DEMO codes resolve to a piece with a DEMO serial", () => {
    for (const code of demoCertificateCodes) {
      const r = demoCertificate(code);
      expect(r.status).toBe("DEMO");
      if (r.status === "DEMO") {
        expect(r.code).toBe(code);
        expect(r.serial).toBe(demoSerial(r.piece.slug));
        expect(parseCreationSerial(r.serial)?.craftCode).toBe("DEMO");
      }
    }
  });

  it("covers superseded, suspended and revoked states", () => {
    expect(demoStatusCertificates.map((c) => c.status).sort()).toEqual(["REVOKED", "SUPERSEDED", "SUSPENDED"]);
    for (const { code, status } of demoStatusCertificates) {
      const r = demoCertificate(code);
      expect(r.status).toBe(status);
      if (r.status === "SUPERSEDED") {
        expect(r.current.status).toBe("DEMO");
        if (r.current.status === "DEMO") expect(r.current.piece.slug).toBe(r.piece.slug);
      }
    }
  });

  it("accepts typed variants and pasted URLs", () => {
    const code = demoCertificateCodes[0] as string;
    expect(demoCertificate(code.toLowerCase().replace(/-/g, " ")).status).toBe("DEMO");
    expect(demoCertificate(code.replace("DEM0", "DEMO")).status).toBe("DEMO");
    expect(demoCertificate(`https://astitva.example/verify/${code}`).status).toBe("DEMO");
  });

  it("answers mistyped and unknown codes", () => {
    const code = demoCertificateCodes[0] as string;
    const wrong = code.slice(0, -1) + (code.endsWith("0") ? "1" : "0");
    expect(demoCertificate(wrong)).toMatchObject({ status: "MALFORMED", reason: "CHECK_CHARACTER" });
    expect(demoCertificate("7QX4-M2K9-TR3B-4").status).toBe("NOT_FOUND");
  });
});

describe("demo serials", () => {
  it("every piece has a unique creationSerial-format DEMO serial", () => {
    const serials = getPieces().map((p) => demoSerial(p.slug));
    for (const s of serials) expect(parseCreationSerial(s ?? "")).not.toBeNull();
    expect(new Set(serials).size).toBe(serials.length);
    expect(demoSerial("no-such-piece")).toBeNull();
  });
});

describe("categories (CHANGES_DEC10 §4)", () => {
  const assignments: Record<string, string[]> = {
    "home-decor": ["terracotta-lotus-tile", "blue-pottery-bowl", "kalamkari-wall-hanging", "longpi-kettle"],
    "artisan-art": ["saraswati-wood-carving", "pattachitra-panel", "dhokra-horse", "bankura-horse"],
    "luxury-gifting": ["dhokra-tribal-couple", "dhokra-lamp", "channapatna-spinning-top"],
    "limited-edition": ["standing-bronze-figure", "bidri-vase"],
  };

  it("has the four categories, each with a title, summary and hero image of one of its pieces", () => {
    expect(getCategories().map((c) => c.slug)).toEqual(Object.keys(assignments));
    for (const c of getCategories()) {
      expect(c.title && c.summary && c.hero.src && c.hero.alt).toBeTruthy();
      expect(getPiece(c.hero.pieceSlug)?.category).toBe(c.slug);
      expect(getCategory(c.slug)).toBe(c);
    }
    expect(getCategory("no-such-category")).toBeNull();
  });

  it("assigns every piece as §4 says", () => {
    for (const [slug, members] of Object.entries(assignments)) {
      expect(getPieces({ category: slug }).map((p) => p.slug).sort()).toEqual([...members].sort());
    }
    expect(getPieces().length).toBe(Object.values(assignments).flat().length);
  });
});

describe("content integrity", () => {
  it("every piece resolves its craft and maker, and every maker its craft", () => {
    for (const p of getPieces()) {
      expect(getCraft(p.craftSlug), p.slug).not.toBeNull();
      expect(getMaker(p.makerSlug)?.craftSlug, p.slug).toBe(p.craftSlug);
    }
    for (const m of getMakers()) expect(getCraft(m.craftSlug), m.slug).not.toBeNull();
  });

  it("holds exactly the crafts of the house, after the removals of CHANGES_DEC10 §5", () => {
    expect(getCrafts().map((c) => c.slug).sort()).toEqual(
      ["bidriware", "blue-pottery", "bronze-casting", "channapatna", "dhokra", "kalamkari", "longpi", "pattachitra", "terracotta", "wood-carving"],
    );
    expect(getMakers().every((m) => getPieces({ makerSlug: m.slug }).length > 0)).toBe(true);
  });

  it("the founder's four pieces are real, photo-only and priced as placeholders (§6)", () => {
    const founder = ["saraswati-wood-carving", "terracotta-lotus-tile", "standing-bronze-figure", "dhokra-tribal-couple"];
    for (const slug of founder) {
      const p = getPiece(slug);
      expect(p, slug).not.toBeNull();
      if (!p) continue;
      expect(p.isDemo).toBe(false);
      expect(p.priceConfirmed).toBe(false);
      expect(p.price.amountMinor).toBeGreaterThan(0);
      expect(p.model).toBeNull();
      expect(p.images.spin).toEqual([]);
      expect(p.images.hero).toMatch(new RegExp(`/products/${slug}/hero\\.webp$`));
      expect(p.images.details).toEqual([expect.stringMatching(/detail-1\.webp$/), expect.stringMatching(/detail-2\.webp$/)]);
      expect(p.images.cutout).toMatch(/cutout\.webp$/);
      expect(getMaker(p.makerSlug)).toMatchObject({ isHouseWorkshop: true, isDemo: false });
    }
    expect(getPiece("saraswati-wood-carving")?.isSacredFigure).toBe(true);
    expect(getPiece("standing-bronze-figure")?.isSacredFigure).toBe(true);
    expect(getCraft("wood-carving")?.name).toBe("Wood carving");
    expect(getCraft("bronze-casting")?.name).toBe("Bronze casting (lost-wax)");
  });

  it("the Viewing Room hang holds 7 to 9 known pieces, the founder's four among them", () => {
    const hang = viewingRoomHang();
    expect(hang.length).toBeGreaterThanOrEqual(7);
    expect(hang.length).toBeLessThanOrEqual(9);
    const slugs = hang.map((h) => h.pieceSlug);
    for (const s of slugs) expect(getPiece(s), s).not.toBeNull();
    expect(slugs).toEqual(expect.arrayContaining(["saraswati-wood-carving", "terracotta-lotus-tile", "standing-bronze-figure", "dhokra-tribal-couple"]));
    expect(new Set(hang.map((h) => h.anchorId)).size).toBe(hang.length);
  });

  it("search finds the new crafts and the categories", () => {
    expect(searchAll("wood carving").crafts.map((c) => c.slug)).toContain("wood-carving");
    expect(searchAll("saraswati").pieces.map((p) => p.slug)).toEqual(["saraswati-wood-carving"]);
    expect(searchAll("gifting").collections.map((c) => c.slug)).toEqual(["luxury-gifting"]);
  });
});
