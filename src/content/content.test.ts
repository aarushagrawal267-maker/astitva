import { describe, expect, it } from "vitest";
import { formatPublicCode, parseCreationSerial, parsePublicCode } from "@/lib/ids";
import { demoCertificate, demoCertificateCodes, demoSerial, demoStatusCertificates, getPieces } from "./index";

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
