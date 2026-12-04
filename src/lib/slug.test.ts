import { describe, expect, it, vi } from "vitest";
import { SLUG_MAX_LENGTH, isValidSlug, slugify, uniqueSlug } from "./slug";

describe("slugify", () => {
  it("makes ASCII hyphenated slugs", () => {
    expect(slugify("Kashmir Papier-mâché")).toBe("kashmir-papier-mache");
    expect(slugify("Dhokra, Bastar")).toBe("dhokra-bastar");
    expect(slugify("  The Haveli Alcove  ")).toBe("the-haveli-alcove");
    expect(slugify("Brass & Bell-metal Work")).toBe("brass-and-bell-metal-work");
    expect(slugify("The Maker’s Hand")).toBe("the-makers-hand");
    expect(slugify("Pattachitra — Raghurajpur, Odisha")).toBe("pattachitra-raghurajpur-odisha");
    expect(slugify("Straße Æon Œuvre Øre Łódź Þing đ ð ı")).toBe("strasse-aeon-oeuvre-ore-lodz-thing-d-d-i");
    expect(slugify("Ｆｕｌｌｗｉｄｔｈ ①")).toBe("fullwidth-1");
    expect(slugify("Edition 2027")).toBe("edition-2027");
  });

  it("returns empty for text with no ASCII form", () => {
    expect(slugify("ढोकरा")).toBe("");
    expect(slugify("---")).toBe("");
    expect(slugify("")).toBe("");
  });

  it("truncates at a word boundary", () => {
    const long = "a".repeat(10) + " " + "b".repeat(10) + " " + "c".repeat(10);
    expect(slugify(long, 25)).toBe(`${"a".repeat(10)}-${"b".repeat(10)}`);
    expect(slugify(long, 21)).toBe(`${"a".repeat(10)}-${"b".repeat(10)}`); // cut falls just before a hyphen
    expect(slugify("x".repeat(100))).toBe("x".repeat(SLUG_MAX_LENGTH));
    expect(slugify("abc def", 3)).toBe("abc");
    expect(slugify("abc-def", 4)).toBe("abc");
    expect(() => slugify("a", 0)).toThrow(RangeError);
  });

  it("always produces a valid slug or empty", () => {
    for (const input of ["Ä Ö Ü", "--a--b--", "Ünïcödé Tëxt 123", "a".repeat(200), "A_B.C/D"]) {
      const slug = slugify(input);
      expect(slug === "" || isValidSlug(slug)).toBe(true);
    }
  });
});

describe("isValidSlug", () => {
  it("accepts and rejects", () => {
    expect(isValidSlug("dhokra-bastar")).toBe(true);
    expect(isValidSlug("a1")).toBe(true);
    expect(isValidSlug("")).toBe(false);
    expect(isValidSlug("Dhokra")).toBe(false);
    expect(isValidSlug("a--b")).toBe(false);
    expect(isValidSlug("-a")).toBe(false);
    expect(isValidSlug("a-")).toBe(false);
    expect(isValidSlug("a_b")).toBe(false);
    expect(isValidSlug("a".repeat(81))).toBe(false);
  });
});

describe("uniqueSlug", () => {
  it("returns the base when free", async () => {
    await expect(uniqueSlug("dhokra", () => false)).resolves.toBe("dhokra");
  });

  it("appends the first free suffix (sync and async lookups)", async () => {
    const taken = new Set(["dhokra", "dhokra-2", "dhokra-3"]);
    await expect(uniqueSlug("dhokra", (s) => taken.has(s))).resolves.toBe("dhokra-4");
    await expect(uniqueSlug("dhokra", async (s) => taken.has(s))).resolves.toBe("dhokra-4");
  });

  it("keeps within the maximum length", async () => {
    const base = `${"a".repeat(77)}-bc`; // 80 characters
    const result = await uniqueSlug(base, (s) => s === base);
    expect(result).toBe(`${"a".repeat(77)}-2`);
    expect(result.length).toBeLessThanOrEqual(SLUG_MAX_LENGTH);
    expect(isValidSlug(result)).toBe(true);
  });

  it("rejects invalid bases and gives up eventually", async () => {
    await expect(uniqueSlug("Not Valid", () => false)).rejects.toThrow(RangeError);
    const isTaken = vi.fn(() => true);
    await expect(uniqueSlug("x", isTaken, 5)).rejects.toThrow(/No free slug/);
    expect(isTaken).toHaveBeenCalledTimes(5);
  });
});
