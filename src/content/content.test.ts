import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { stripBasePath } from "@/lib/asset";
import { formatPublicCode, parseCreationSerial, parsePublicCode } from "@/lib/ids";
import { demoCertificate, demoCertificateCodes, demoSerial, demoStatusCertificates, getCategories, getCategory, getCraft, getCrafts, getJournal, getMaker, getMakers, getPiece, getPieces, inCategory, MODEL_IMPRESSION_CAPTION, piecePlace, placeLabel, REGION_TBC, searchAll, viewingRoomHang } from "./index";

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
  // Each piece's home category, exactly as the founder's brief assigns them.
  const assignments: Record<string, string[]> = {
    "home-decor": ["terracotta-lotus-tile", "blue-pottery-bowl", "kalamkari-wall-hanging", "longpi-kettle"],
    "artisan-art": ["saraswati-wood-carving", "pattachitra-panel", "dhokra-horse", "bankura-horse"],
    "luxury-gifting": ["dhokra-tribal-couple", "dhokra-lamp", "channapatna-spinning-top"],
    "limited-edition": ["standing-bronze-figure", "bidri-vase"],
  };
  /** Pieces also shown in a further collection (`alsoIn`): none, until the founder approves one. */
  const alsoIn: Record<string, string[]> = {};

  it("has the four categories, each with a title, summary, intro and hero image of one of its pieces", () => {
    expect(getCategories().map((c) => c.slug)).toEqual(Object.keys(assignments));
    for (const c of getCategories()) {
      expect(c.title && c.summary && c.intro && c.hero.src && c.hero.alt).toBeTruthy();
      expect(c.intro).not.toBe(c.summary);
      expect(getPiece(c.hero.pieceSlug)?.category).toBe(c.slug);
      expect(getCategory(c.slug)).toBe(c);
    }
    expect(getCategory("no-such-category")).toBeNull();
  });

  it("gives every piece one home category, and lists alsoIn pieces in their further collections", () => {
    for (const [slug, members] of Object.entries(assignments)) {
      expect(getPieces().filter((p) => p.category === slug).map((p) => p.slug).sort()).toEqual([...members].sort());
      const listed = [...members, ...(alsoIn[slug] ?? [])];
      expect(getPieces({ category: slug }).map((p) => p.slug).sort()).toEqual(listed.sort());
      for (const p of getPieces({ category: slug })) expect(inCategory(p, slug)).toBe(true);
    }
    expect(getPieces().length).toBe(Object.values(assignments).flat().length);
    for (const p of getPieces()) expect(p.alsoIn ?? [], p.slug).not.toContain(p.category);
    expect(getPiece("saraswati-wood-carving")?.category).toBe("artisan-art");
    expect(getPiece("standing-bronze-figure")?.category).toBe("limited-edition");
  });
});

describe("the founder's pieces' sizes (CHANGES_DEC10 §10)", () => {
  // Heights from the brief; width and depth are the extents of each model.glb, which is built at that height.
  const sizes: Record<string, [number, number, number]> = {
    "saraswati-wood-carving": [45, 28, 14],
    "terracotta-lotus-tile": [30, 30, 3],
    "standing-bronze-figure": [60, 25, 20],
    "dhokra-tribal-couple": [40, 29, 7],
  };
  it("gives each the brief's height, marked as not yet confirmed", () => {
    for (const [slug, [h, w, d]] of Object.entries(sizes)) {
      const p = getPiece(slug);
      expect(p?.dimensionsCm, slug).toEqual({ h, w, d });
      expect(p?.dimensionsConfirmed, slug).toBe(false);
    }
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
      ["bidriware", "blue-pottery", "bronze-casting", "channapatna", "dhokra", "kalamkari", "longpi", "pattachitra", "terracotta", "terracotta-relief", "wood-carving"],
    );
    expect(getMakers().every((m) => getPieces({ makerSlug: m.slug }).length > 0)).toBe(true);
  });

  it("the founder's four pieces are real photographs, with a labelled 3D impression, priced as placeholders (§6)", () => {
    const founder = ["saraswati-wood-carving", "terracotta-lotus-tile", "standing-bronze-figure", "dhokra-tribal-couple"];
    for (const slug of founder) {
      const p = getPiece(slug);
      expect(p, slug).not.toBeNull();
      if (!p) continue;
      expect(p.isDemo).toBe(false);
      expect(p.priceConfirmed).toBe(false);
      expect(p.price.amountMinor).toBeGreaterThan(0);
      expect(p.modelIsImpression).toBe(true);
      expect(p.model).toMatchObject({
        glb: expect.stringMatching(new RegExp(`/products/${slug}/model\\.glb$`)),
        poster: expect.stringMatching(new RegExp(`/products/${slug}/poster\\.webp$`)),
      });
      expect(p.model?.sizeMB).toBeGreaterThan(0);
      expect(p.images.spin).toHaveLength(36);
      expect(p.images.spin[0]).toMatch(new RegExp(`/products/${slug}/spin/00\\.webp$`));
      expect(p.images.spin[35]).toMatch(new RegExp(`/products/${slug}/spin/35\\.webp$`));
      for (const url of [p.model?.glb ?? "", p.model?.poster ?? "", ...p.images.spin])
        expect(existsSync(path.join(process.cwd(), "public", stripBasePath(url))), url).toBe(true);
      expect(p.images.hero).toMatch(new RegExp(`/products/${slug}/hero\\.webp$`));
      expect(p.images.details).toEqual([expect.stringMatching(/detail-1\.webp$/), expect.stringMatching(/detail-2\.webp$/)]);
      expect(p.images.cutout).toMatch(/cutout\.webp$/);
      expect(getMaker(p.makerSlug)).toMatchObject({ isHouseWorkshop: true, isDemo: false });
    }
    expect(getPieces().filter((p) => p.modelIsImpression).map((p) => p.slug).sort()).toEqual([...founder].sort());
    expect(MODEL_IMPRESSION_CAPTION).toBe("3D impression from photograph — not a scan of the piece");
    expect(getPiece("saraswati-wood-carving")?.isSacredFigure).toBe(true);
    expect(getPiece("standing-bronze-figure")?.isSacredFigure).toBe(true);
    expect(getCraft("wood-carving")?.name).toBe("Wood carving");
    expect(getCraft("bronze-casting")?.name).toBe("Bronze casting (lost-wax)");
  });

  it("the lotus tile is terracotta relief from its house workshop; Bankura terracotta stays a demo craft (cultural review 9)", () => {
    expect(getCraft("terracotta-relief")).toMatchObject({ name: "Terracotta relief", family: "Ceramic", isDemo: false });
    expect(getCraft("terracotta-relief")?.image).toMatch(/\/products\/terracotta-lotus-tile\/hero\.webp$/);
    expect(getPiece("terracotta-lotus-tile")).toMatchObject({ craftSlug: "terracotta-relief", makerSlug: "house-terracotta-relief" });
    expect(getMaker("house-terracotta-relief")).toMatchObject({ label: "The house's terracotta relief workshop", isHouseWorkshop: true, isDemo: false });
    expect(getMaker("house-terracotta")).toBeNull();
    expect(getCraft("terracotta")).toMatchObject({ name: "Bankura terracotta", region: "Bankura", isDemo: true });
    expect(getPiece("bankura-horse")?.craftSlug).toBe("terracotta");
  });

  it("the founder's pieces carry the reviewed titles, stories and worship care (cultural review 1, 5, 13, 18)", () => {
    expect(getPiece("dhokra-tribal-couple")?.title).toBe("Dhokra couple");
    expect(getPiece("dhokra-tribal-couple")?.story).not.toMatch(/tribal/i);
    expect(getCategory("luxury-gifting")?.hero.alt).not.toMatch(/tribal/i);
    expect(getPiece("saraswati-wood-carving")?.story).toMatch(/^Saraswati, goddess of learning, music and the arts/);
    expect(getPiece("saraswati-wood-carving")?.care.some((c) => c.startsWith("If kept for worship"))).toBe(true);
    expect(getPiece("standing-bronze-figure")?.title).toBe("Standing figure in bronze");
    expect(getPiece("standing-bronze-figure")?.care.some((c) => c.includes("abhishekam"))).toBe(true);
    for (const slug of ["saraswati-wood-carving", "standing-bronze-figure"]) {
      expect(getPiece(slug)?.care[0]).toMatch(/never on the floor/);
    }
  });

  it("states GI status without public caveats (cultural review 4, brand review 17)", () => {
    for (const c of getCrafts()) expect(c.giStatus, c.slug).not.toMatch(/verify/i);
    expect(getCraft("dhokra")?.giStatus).toContain("“Bastar Dhokra” is a registered Geographical Indication");
    expect(getCraft("longpi")?.giStatus).toBe("GI application filed (2025); not yet registered");
    expect(getCraft("longpi")?.summary).not.toMatch(/stoneware/i);
    expect(getPiece("longpi-kettle")?.story).not.toMatch(/stoneware/i);
  });

  it("orders Bidri making as practised: darken, engrave, inlay, then blacken with Bidar soil (cultural review 12)", () => {
    const process = getCraft("bidriware")?.process ?? [];
    const at = (word: string) => process.findIndex((s) => s.includes(word));
    expect(at("copper sulphate")).toBeLessThan(at("engraved"));
    expect(at("engraved")).toBeLessThan(at("hammered into the grooves"));
    expect(at("hammered into the grooves")).toBeLessThan(at("Bidar soil"));
  });

  it("demo piece titles are in sentence case (brand review 12)", () => {
    for (const p of getPieces().filter((x) => x.isDemo)) {
      const rest = p.title.split(" ").slice(1).filter((w) => !/^\(/.test(w));
      expect(rest.every((w) => w === w.toLowerCase()), p.title).toBe(true);
    }
  });

  it("placeLabel hides an unconfirmed region, and founder pieces take their place from the maker, not a demo craft (finish gate 3)", () => {
    expect(placeLabel("Bastar", "Chhattisgarh")).toBe("Bastar, Chhattisgarh");
    expect(placeLabel("Bastar", "")).toBe("Bastar");
    expect(placeLabel(REGION_TBC, "India")).toBe("");
    expect(placeLabel(REGION_TBC, "")).toBe("");
    for (const m of getMakers().filter((x) => x.isHouseWorkshop)) {
      expect(placeLabel(m.district, m.state), m.slug).toBe("");
      expect(m.label, m.slug).not.toMatch(/Bastar|Bankura|Odisha|Chhattisgarh/);
    }
    for (const p of getPieces().filter((x) => !x.isDemo)) expect(piecePlace(p), p.slug).toBe("");
    expect(getCraft("dhokra")?.region).toBe("Bastar");
    expect(piecePlace(getPiece("dhokra-horse")!)).toBe("Bastar, Chhattisgarh");
  });

  it("every category has one hero, a founder photograph (finish gate 6)", () => {
    for (const c of getCategories()) {
      expect(c.hero.src, c.slug).toMatch(new RegExp(`/products/${c.hero.pieceSlug}/hero\\.webp$`));
      expect(getPiece(c.hero.pieceSlug)?.isDemo, c.slug).toBe(false);
    }
  });

  it("images.card is the cut-out for founder pieces and the hero for demo pieces (finish gate 7)", () => {
    for (const p of getPieces()) {
      if (p.isDemo) expect(p.images.card, p.slug).toBe(p.images.hero);
      else expect(p.images.card, p.slug).toMatch(new RegExp(`/products/${p.slug}/cutout\\.webp$`));
    }
  });

  it("every journal post has one cover; lost-wax uses the founder's bronze and has no demo aside (finish gate 17)", () => {
    for (const j of getJournal()) {
      expect(j.cover, j.slug).toBeTruthy();
      expect(j.image, j.slug).toBe(j.cover);
      expect(j.body.join(" "), j.slug).not.toMatch(/general introduction written for the demonstration site/);
    }
    expect(getJournal().find((j) => j.slug === "what-lost-wax-means")?.cover).toMatch(/\/products\/standing-bronze-figure\/hero\.webp$/);
  });

  it("the lost-wax journal note distinguishes Dhokra's clay core from solid South Indian icons (cultural review 15)", () => {
    expect(getJournal().find((j) => j.slug === "what-lost-wax-means")?.body[0]).toMatch(/in South Indian bronze icons, usually solid/);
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
