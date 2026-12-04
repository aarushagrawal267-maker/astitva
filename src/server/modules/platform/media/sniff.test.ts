import { crc32 } from "node:zlib";
import { describe, expect, it } from "vitest";
import { detectFormat, sniff } from "./sniff";

// Magic-byte sniffing (§7.7 step 3, §17.2): the declared type is ignored; containers get
// structural checks (GLB header, USDZ as an uncompressed zip, archive path traversal).

const bytes = (...parts: (number[] | string | Uint8Array)[]) =>
  Buffer.concat(parts.map((part) => (typeof part === "string" ? Buffer.from(part, "latin1") : Buffer.from(part))));

function glb(json: object, opts: { version?: number; lengthDelta?: number } = {}): Uint8Array {
  let text = JSON.stringify(json);
  while (text.length % 4 !== 0) text += " ";
  const total = 12 + 8 + text.length;
  const header = Buffer.alloc(20);
  header.write("glTF", 0, "latin1");
  header.writeUInt32LE(opts.version ?? 2, 4);
  header.writeUInt32LE(total + (opts.lengthDelta ?? 0), 8);
  header.writeUInt32LE(text.length, 12);
  header.writeUInt32LE(0x4e4f534a, 16);
  return Buffer.concat([header, Buffer.from(text, "utf8")]);
}

type ZipEntry = { name: string; data: Buffer; method?: number; flags?: number; uncompressedSize?: number };

/** Minimal zip writer for tests (STORED unless told otherwise). */
function zip(entries: ZipEntry[]): Uint8Array {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const entry of entries) {
    const name = Buffer.from(entry.name, "utf8");
    const crc = crc32(entry.data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(entry.flags ?? 0, 6);
    local.writeUInt16LE(entry.method ?? 0, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(entry.data.length, 18);
    local.writeUInt32LE(entry.uncompressedSize ?? entry.data.length, 22);
    local.writeUInt16LE(name.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(entry.flags ?? 0, 8);
    central.writeUInt16LE(entry.method ?? 0, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(entry.data.length, 20);
    central.writeUInt32LE(entry.uncompressedSize ?? entry.data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, name, entry.data);
    centrals.push(central, name);
    offset += 30 + name.length + entry.data.length;
  }
  const directory = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(directory.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, eocd]);
}

const IMAGES = ["jpeg", "png", "webp", "avif", "tiff"] as const;

describe("detectFormat", () => {
  it("recognises each supported signature", () => {
    expect(detectFormat(bytes([0xff, 0xd8, 0xff, 0xe0], "rest"))).toBe("jpeg");
    expect(detectFormat(bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], "rest"))).toBe("png");
    expect(detectFormat(bytes("RIFF", [0, 0, 0, 0], "WEBPVP8 "))).toBe("webp");
    expect(detectFormat(bytes([0, 0, 0, 0x1c], "ftypavif", [0, 0, 0, 0], "avifmif1miaf"))).toBe("avif");
    expect(detectFormat(bytes([0, 0, 0, 0x18], "ftypmif1", [0, 0, 0, 0], "mif1heic"))).toBeNull(); // HEIC is not accepted
    expect(detectFormat(bytes([0x49, 0x49, 0x2a, 0x00], "rest"))).toBe("tiff");
    expect(detectFormat(bytes("%PDF-1.7\n"))).toBe("pdf");
    expect(detectFormat(bytes([0xab, 0x4b, 0x54, 0x58, 0x20, 0x32, 0x30, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("ktx2");
    expect(detectFormat(bytes("#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n"))).toBe("hdr");
    expect(detectFormat(glb({ asset: { version: "2.0" } }))).toBe("glb");
    expect(detectFormat(bytes("GIF89a"))).toBeNull();
  });
});

describe("sniff", () => {
  it("ignores the declared type: a text file is not an image whatever it is called", () => {
    const result = sniff(bytes("definitely not a jpeg"), IMAGES);
    expect(result).toEqual({ ok: false, reason: expect.stringContaining("do not match") });
  });

  it("refuses a format that the purpose does not accept", () => {
    expect(sniff(bytes("%PDF-1.7\n%%EOF\n"), IMAGES)).toMatchObject({ ok: false });
    expect(sniff(bytes([0xff, 0xd8, 0xff, 0xe0], "jpeg body"), ["pdf"])).toMatchObject({ ok: false });
  });

  it("refuses SVG and other markup outright", () => {
    expect(sniff(bytes('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"/>'), IMAGES)).toMatchObject({ ok: false, reason: expect.stringContaining("SVG") });
    expect(sniff(bytes("﻿  <svg/>"), IMAGES)).toMatchObject({ ok: false });
  });

  it("refuses empty files", () => {
    expect(sniff(new Uint8Array(), IMAGES)).toMatchObject({ ok: false });
  });

  it("accepts a well-formed GLB and rejects a broken header", () => {
    expect(sniff(glb({ asset: { version: "2.0" } }), ["glb"])).toEqual({ ok: true, format: "glb" });
    expect(sniff(glb({ asset: { version: "2.0" } }, { version: 1 }), ["glb"])).toMatchObject({ ok: false });
    expect(sniff(glb({ asset: { version: "2.0" } }, { lengthDelta: 8 }), ["glb"])).toMatchObject({ ok: false });
    expect(sniff(glb({ asset: { version: "1.0" } }), ["glb"])).toMatchObject({ ok: false });
  });

  it("refuses PDFs with active content", () => {
    expect(sniff(bytes("%PDF-1.7\n1 0 obj << /Type /Catalog >> endobj\n%%EOF\n"), ["pdf"])).toEqual({ ok: true, format: "pdf" });
    expect(sniff(bytes("%PDF-1.7\n1 0 obj << /OpenAction << /S /JavaScript /JS (app.alert(1)) >> >> endobj\n%%EOF\n"), ["pdf"])).toMatchObject({ ok: false });
  });

  describe("USDZ", () => {
    const layer = Buffer.from("#usda 1.0\n");
    it("accepts an uncompressed zip whose first entry is a USD layer", () => {
      expect(sniff(zip([{ name: "model.usdc", data: layer }, { name: "textures/a.png", data: Buffer.from("png") }]), ["usdz"])).toEqual({ ok: true, format: "usdz" });
    });
    it("rejects compressed entries, a non-USD first entry and path traversal", () => {
      expect(sniff(zip([{ name: "model.usdc", data: layer, method: 8 }]), ["usdz"])).toMatchObject({ ok: false, reason: expect.stringContaining("uncompressed") });
      expect(sniff(zip([{ name: "readme.txt", data: layer }]), ["usdz"])).toMatchObject({ ok: false });
      expect(sniff(zip([{ name: "model.usdc", data: layer }, { name: "../../etc/passwd", data: layer }]), ["usdz"])).toMatchObject({ ok: false, reason: expect.stringContaining("unsafe path") });
      expect(sniff(zip([{ name: "/abs.usdc", data: layer }]), ["usdz"])).toMatchObject({ ok: false });
    });
    it("rejects a truncated zip", () => {
      const whole = zip([{ name: "model.usdc", data: layer }]);
      expect(sniff(whole.subarray(0, whole.length - 10), ["usdz"])).toMatchObject({ ok: false });
    });
  });

  describe("capture archives", () => {
    it("accepts a plain archive and rejects zip bombs, encryption and traversal", () => {
      expect(sniff(zip([{ name: "scan/photo-001.jpg", data: Buffer.alloc(100, 1) }]), ["zip"])).toEqual({ ok: true, format: "zip" });
      expect(sniff(zip([{ name: "bomb.bin", data: Buffer.alloc(100), method: 8, uncompressedSize: 1_000_000 }]), ["zip"])).toMatchObject({ ok: false, reason: expect.stringContaining("ratio") });
      expect(sniff(zip([{ name: "secret.bin", data: Buffer.alloc(10), flags: 1 }]), ["zip"])).toMatchObject({ ok: false, reason: expect.stringContaining("Encrypted") });
      expect(sniff(zip([{ name: "a\\..\\b", data: Buffer.alloc(10) }]), ["zip"])).toMatchObject({ ok: false });
      expect(sniff(zip([{ name: "big.bin", data: Buffer.alloc(10), uncompressedSize: 2000 }]), ["zip"], { maxEntries: 10, maxUncompressedBytes: 1000 })).toMatchObject({ ok: false });
    });
    it("does not accept a zip where only USDZ is allowed to be a zip, and vice versa", () => {
      expect(sniff(zip([{ name: "x.jpg", data: Buffer.alloc(10) }]), ["glb"])).toMatchObject({ ok: false });
    });
  });
});
