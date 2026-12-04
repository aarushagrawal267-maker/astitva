import { describe, expect, it, vi } from "vitest";
import {
  CROCKFORD_ALPHABET,
  PUBLIC_CODE_LENGTH,
  classifyIdentifier,
  creationSerial,
  crockfordCheckCharacter,
  formatPublicCode,
  generatePublicCode,
  hasValidCheckCharacter,
  isCraftCode,
  isCreationSerial,
  isCrockford,
  isOrderNumber,
  isUuid,
  isValidPublicCode,
  normalizeCrockford,
  normalizeOrderNumber,
  orderNumber,
  parseCreationSerial,
  parsePublicCode,
  randomCrockford,
  randomToken,
  uuidv7,
  uuidv7Timestamp,
} from "./ids";

describe("Crockford base32", () => {
  it("has 32 symbols without I, L, O, U", () => {
    expect(CROCKFORD_ALPHABET).toHaveLength(32);
    expect(CROCKFORD_ALPHABET).not.toMatch(/[ILOU]/);
  });

  it("generates random strings in the alphabet", () => {
    const value = randomCrockford(64);
    expect(value).toHaveLength(64);
    expect(isCrockford(value)).toBe(true);
    expect(() => randomCrockford(0)).toThrow(RangeError);
    expect(() => randomCrockford(1.5)).toThrow(RangeError);
  });

  it("covers every symbol over many draws (no modulo bias by construction)", () => {
    const seen = new Set(randomCrockford(4000));
    expect(seen.size).toBe(32);
  });

  it("normalises human input", () => {
    expect(normalizeCrockford(" 7k2m-9qxd ")).toBe("7K2M9QXD");
    expect(normalizeCrockford("il-o.O_x–y")).toBe("1100XY");
    expect(normalizeCrockford("u")).toBe("U");
    expect(isCrockford("U")).toBe(false);
    expect(isCrockford("")).toBe(false);
  });
});

describe("Luhn mod 32 check character", () => {
  it("validates what it generates", () => {
    for (let i = 0; i < 500; i += 1) {
      const body = randomCrockford(12);
      expect(hasValidCheckCharacter(body + crockfordCheckCharacter(body))).toBe(true);
    }
  });

  it("matches a hand-computed value", () => {
    // "1": factor 2 → 2 → sum 2 → (32 - 2) % 32 = 30 → "Y".
    expect(crockfordCheckCharacter("1")).toBe("Y");
    // "00": sum 0 → check "0".
    expect(crockfordCheckCharacter("00")).toBe("0");
    // "G" (16): 2 × 16 = 32 → 1 + 0 = 1 → 31 → "Z".
    expect(crockfordCheckCharacter("G")).toBe("Z");
  });

  it("catches every single-character substitution and most adjacent transpositions", () => {
    const body = "7K2M9QXDAB3C";
    const code = body + crockfordCheckCharacter(body);
    for (let i = 0; i < code.length; i += 1) {
      for (const replacement of CROCKFORD_ALPHABET) {
        if (replacement === code[i]) continue;
        const mutated = code.slice(0, i) + replacement + code.slice(i + 1);
        expect(hasValidCheckCharacter(mutated)).toBe(false);
      }
    }
    let caught = 0;
    for (let i = 0; i < code.length - 1; i += 1) {
      if (code[i] === code[i + 1]) continue;
      const swapped = code.slice(0, i) + code[i + 1] + code[i] + code.slice(i + 2);
      if (!hasValidCheckCharacter(swapped)) caught += 1;
    }
    expect(caught).toBeGreaterThanOrEqual(code.length - 2);
  });

  it("rejects short or invalid input", () => {
    expect(hasValidCheckCharacter("0")).toBe(false);
    expect(hasValidCheckCharacter("AU")).toBe(false);
    expect(() => crockfordCheckCharacter("U")).toThrow(RangeError);
  });
});

describe("publicCode", () => {
  it("generates 13 valid characters", () => {
    const codes = new Set<string>();
    for (let i = 0; i < 200; i += 1) {
      const code = generatePublicCode();
      expect(code).toHaveLength(PUBLIC_CODE_LENGTH);
      expect(isValidPublicCode(code)).toBe(true);
      codes.add(code);
    }
    expect(codes.size).toBe(200);
  });

  it("formats XXXX-XXXX-XXXX-X", () => {
    const code = generatePublicCode();
    const display = formatPublicCode(code);
    expect(display).toMatch(/^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]$/);
    expect(display.replace(/-/g, "")).toBe(code);
    expect(formatPublicCode(display.toLowerCase())).toBe(display);
    expect(() => formatPublicCode("nope")).toThrow(RangeError);
  });

  it("parses typed, lower-case, confusable and URL input", () => {
    const body = "0123456789AB";
    const code = body + crockfordCheckCharacter(body);
    const display = formatPublicCode(code);
    expect(parsePublicCode(display)).toEqual({ ok: true, code });
    expect(parsePublicCode(`  ${display.toLowerCase()}  `)).toEqual({ ok: true, code });
    expect(parsePublicCode(display.replace("0", "O").replace("1", "l"))).toEqual({ ok: true, code });
    expect(parsePublicCode(`https://example.invalid/verify/${display}?src=qr#top`)).toEqual({
      ok: true,
      code,
    });
    expect(parsePublicCode(`/verify/${code}`)).toEqual({ ok: true, code });
    expect(parsePublicCode(`example.invalid/${code}/`)).toEqual({ ok: true, code });
  });

  it("explains failures", () => {
    const body = "0123456789AB";
    const check = crockfordCheckCharacter(body);
    const wrong = CROCKFORD_ALPHABET[(CROCKFORD_ALPHABET.indexOf(check) + 1) % 32] as string;
    expect(parsePublicCode("")).toEqual({ ok: false, reason: "EMPTY" });
    expect(parsePublicCode(" - ")).toEqual({ ok: false, reason: "EMPTY" });
    expect(parsePublicCode("https://example.invalid/verify/")).toEqual({ ok: false, reason: "EMPTY" });
    expect(parsePublicCode("ABC")).toEqual({ ok: false, reason: "LENGTH" });
    expect(parsePublicCode("0123456789ABU")).toEqual({ ok: false, reason: "CHARACTERS" });
    expect(parsePublicCode("0123-4567-89AB-*")).toEqual({ ok: false, reason: "CHARACTERS" });
    expect(parsePublicCode(body + wrong)).toEqual({ ok: false, reason: "CHECK_CHARACTER" });
    expect(isValidPublicCode(body + wrong)).toBe(false);
  });
});

describe("order number", () => {
  it("generates AST- + 8 Crockford characters", () => {
    const value = orderNumber();
    expect(value).toMatch(/^AST-[0-9A-HJKMNP-TV-Z]{8}$/);
    expect(isOrderNumber(value)).toBe(true);
    expect(orderNumber()).not.toBe(value);
  });

  it("validates and normalises", () => {
    expect(isOrderNumber("AST-7K2M9QXD")).toBe(true);
    expect(isOrderNumber("AST-7K2M9QX")).toBe(false);
    expect(isOrderNumber("ast-7k2m9qxd")).toBe(false);
    expect(normalizeOrderNumber("ast 7k2m-9qxd")).toBe("AST-7K2M9QXD");
    expect(normalizeOrderNumber("AST7K2M9QXO")).toBe("AST-7K2M9QX0");
    expect(normalizeOrderNumber("XYZ-7K2M9QXD")).toBeNull();
    expect(normalizeOrderNumber("AST-7K2M9QXDE")).toBeNull();
    expect(normalizeOrderNumber("AST-7K2M9QXU")).toBeNull();
  });
});

describe("creation serial", () => {
  it("formats AST-{CRAFT}-{YYYY}-{NNNNN}", () => {
    expect(creationSerial("BLP", 2027, 42)).toBe("AST-BLP-2027-00042");
    expect(creationSerial(" dhk ", 2026, 1)).toBe("AST-DHK-2026-00001");
    expect(creationSerial("WWCA", 2030, 99999)).toBe("AST-WWCA-2030-99999");
  });

  it("rejects bad parts", () => {
    expect(() => creationSerial("BL", 2027, 1)).toThrow(/Craft code/);
    expect(() => creationSerial("BLPXY", 2027, 1)).toThrow(/Craft code/);
    expect(() => creationSerial("B1P", 2027, 1)).toThrow(/Craft code/);
    expect(() => creationSerial("BLP", 1999, 1)).toThrow(/year/);
    expect(() => creationSerial("BLP", 10000, 1)).toThrow(/year/);
    expect(() => creationSerial("BLP", 2027.5, 1)).toThrow(/year/);
    expect(() => creationSerial("BLP", 2027, 0)).toThrow(/sequence/);
    expect(() => creationSerial("BLP", 2027, 100000)).toThrow(/sequence/);
    expect(() => creationSerial("BLP", 2027, 1.5)).toThrow(/sequence/);
  });

  it("parses leniently and returns parts", () => {
    expect(parseCreationSerial(" ast - blp - 2027 - 00042 ")).toEqual({
      serial: "AST-BLP-2027-00042",
      craftCode: "BLP",
      year: 2027,
      sequence: 42,
    });
    expect(parseCreationSerial("AST-BLP-1999-00042")).toBeNull();
    expect(parseCreationSerial("AST-BLP-2027-00000")).toBeNull();
    expect(parseCreationSerial("AST-BLP-2027-42")).toBeNull();
    expect(isCreationSerial("AST-BLP-2027-00042")).toBe(true);
    expect(isCreationSerial("AST-7K2M9QXD")).toBe(false);
    expect(isCraftCode("BLP")).toBe(true);
    expect(isCraftCode("blp")).toBe(false);
  });
});

describe("classifyIdentifier", () => {
  it("tells the /verify form what was typed", () => {
    const code = generatePublicCode();
    const check = code.slice(-1);
    const wrong = CROCKFORD_ALPHABET[(CROCKFORD_ALPHABET.indexOf(check) + 1) % 32] as string;
    expect(classifyIdentifier(formatPublicCode(code))).toBe("PUBLIC_CODE");
    expect(classifyIdentifier(code.slice(0, -1) + wrong)).toBe("PUBLIC_CODE_MISTYPED");
    expect(classifyIdentifier("AST-BLP-2027-00042")).toBe("SERIAL");
    expect(classifyIdentifier("ast-7k2m9qxd")).toBe("ORDER_NUMBER");
    expect(classifyIdentifier("hello")).toBe("UNKNOWN");
    expect(classifyIdentifier("")).toBe("UNKNOWN");
  });
});

describe("uuidv7", () => {
  it("is a valid v7 UUID carrying its timestamp", () => {
    const now = Date.UTC(2026, 11, 4, 13, 0, 0);
    const id = uuidv7(now + 10_000);
    expect(isUuid(id)).toBe(true);
    expect(id[14]).toBe("7");
    expect("89ab").toContain(id[19]);
    expect(uuidv7Timestamp(id)).toBe(now + 10_000);
  });

  it("sorts in creation order within and across milliseconds", () => {
    const ids = Array.from({ length: 2000 }, () => uuidv7());
    expect([...ids].sort()).toEqual(ids);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("stays monotonic when the clock goes backwards and when the counter overflows", () => {
    const base = Date.now() + 60_000;
    const first = uuidv7(base);
    const backwards = uuidv7(base - 5_000);
    expect(backwards > first).toBe(true);
    const many = Array.from({ length: 5000 }, () => uuidv7(base));
    expect([...many].sort()).toEqual(many);
    expect(uuidv7Timestamp(many[many.length - 1] as string)).toBeGreaterThan(base);
  });

  it("rejects bad timestamps and reads only v7", () => {
    expect(() => uuidv7(-1)).toThrow(RangeError);
    expect(() => uuidv7(1.5)).toThrow(RangeError);
    expect(uuidv7Timestamp("6ba7b810-9dad-41d1-80b4-00c04fd430c8")).toBeNull();
    expect(uuidv7Timestamp("not-a-uuid")).toBeNull();
    expect(isUuid("6ba7b810-9dad-11d1-80b4-00c04fd430c8")).toBe(true);
    expect(isUuid("6ba7b810-9dad-01d1-80b4-00c04fd430c8")).toBe(false);
  });
});

describe("randomToken", () => {
  it("is base64url with the requested entropy", () => {
    const token = randomToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(randomToken(16)).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(randomToken()).not.toBe(token);
    expect(() => randomToken(8)).toThrow(RangeError);
    expect(() => randomToken(16.5)).toThrow(RangeError);
  });

  it("maps + and / to URL-safe characters", () => {
    const spy = vi
      .spyOn(globalThis.crypto, "getRandomValues")
      .mockImplementation(<T extends ArrayBufferView | null>(array: T): T => {
        if (array instanceof Uint8Array) array.fill(0xfb);
        return array;
      });
    try {
      // 0xfb 0xfb 0xfb → "+/v7" in base64.
      expect(randomToken(18)).toBe("-_v7".repeat(6));
    } finally {
      spy.mockRestore();
    }
  });
});
