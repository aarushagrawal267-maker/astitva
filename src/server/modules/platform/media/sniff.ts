// Magic-byte sniffing (§7.7 step 3, §17.2). The declared content type and the file name are
// ignored: the format is decided from the bytes alone. SVG is never accepted (§17.2).
// Container formats get structural checks, not just a signature:
//   GLB  - header version 2, declared length equals the file size, a JSON first chunk whose
//          `asset.version` is "2.0".
//   USDZ - a zip with every entry STORED (uncompressed, as the format requires), a USD layer
//          as the first entry, bounded entry count, no path traversal (§17.2).
//   ZIP  - capture archives: bounded entry count and uncompressed size, compression ratio cap
//          against zip bombs, no path traversal, no encryption, no zip64 (Phase 1 limit).

export type SniffedFormat = "jpeg" | "png" | "webp" | "avif" | "tiff" | "pdf" | "glb" | "usdz" | "ktx2" | "hdr" | "zip";

export type SniffResult = { ok: true; format: SniffedFormat } | { ok: false; reason: string };

const ascii = (bytes: Uint8Array, start: number, length: number): string => String.fromCharCode(...bytes.subarray(start, start + length));

function startsWith(bytes: Uint8Array, signature: readonly number[], offset = 0): boolean {
  if (bytes.length < offset + signature.length) return false;
  return signature.every((value, index) => bytes[offset + index] === value);
}

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;
const KTX2 = [0xab, 0x4b, 0x54, 0x58, 0x20, 0x32, 0x30, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a] as const;
const ZIP_LOCAL = [0x50, 0x4b, 0x03, 0x04] as const;

/** Identifies the format from its signature only. Structural validation is `validateContainer`. */
export function detectFormat(bytes: Uint8Array): SniffedFormat | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "jpeg";
  if (startsWith(bytes, PNG)) return "png";
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") return "webp";
  if (ascii(bytes, 4, 4) === "ftyp" && isAvifBrand(bytes)) return "avif";
  if (startsWith(bytes, [0x49, 0x49, 0x2a, 0x00]) || startsWith(bytes, [0x4d, 0x4d, 0x00, 0x2a])) return "tiff";
  if (ascii(bytes, 0, 5) === "%PDF-") return "pdf";
  if (ascii(bytes, 0, 4) === "glTF") return "glb";
  if (startsWith(bytes, KTX2)) return "ktx2";
  if (ascii(bytes, 0, 10) === "#?RADIANCE" || ascii(bytes, 0, 6) === "#?RGBE") return "hdr";
  if (startsWith(bytes, ZIP_LOCAL)) return "zip"; // USDZ is a zip; told apart by validateContainer.
  return null;
}

function isAvifBrand(bytes: Uint8Array): boolean {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 16) return false;
  const boxSize = Math.min(view.getUint32(0), bytes.length, 256);
  const brands: string[] = [ascii(bytes, 8, 4)];
  for (let offset = 16; offset + 4 <= boxSize; offset += 4) brands.push(ascii(bytes, offset, 4));
  return brands.includes("avif") || brands.includes("avis");
}

export type ContainerLimits = {
  /** Upper bound on entries in a zip (USDZ or archive). */
  maxEntries: number;
  /** Upper bound on the total uncompressed size of a zip. */
  maxUncompressedBytes: number;
};

export const DEFAULT_CONTAINER_LIMITS: ContainerLimits = { maxEntries: 10_000, maxUncompressedBytes: 4 * 1024 ** 3 };

/**
 * Sniffs the bytes and checks that they are one of `accepted`. `accepted` may contain "usdz",
 * in which case a zip is validated as USDZ; "zip" validates a generic archive.
 */
export function sniff(bytes: Uint8Array, accepted: readonly SniffedFormat[], limits: ContainerLimits = DEFAULT_CONTAINER_LIMITS): SniffResult {
  if (bytes.length === 0) return { ok: false, reason: "The file is empty." };
  if (looksLikeMarkup(bytes)) return { ok: false, reason: "SVG, HTML and XML files are not accepted." };
  const detected = detectFormat(bytes);
  if (detected === null) return { ok: false, reason: "The file's contents do not match any accepted format." };

  let format: SniffedFormat = detected;
  if (detected === "zip") {
    if (accepted.includes("usdz")) format = "usdz";
    else if (!accepted.includes("zip")) return { ok: false, reason: "Zip archives are not accepted for this purpose." };
  }
  if (!accepted.includes(format)) return { ok: false, reason: `A ${format.toUpperCase()} file is not accepted for this purpose.` };

  const problem = validateContainer(format, bytes, limits);
  return problem === null ? { ok: true, format } : { ok: false, reason: problem };
}

function looksLikeMarkup(bytes: Uint8Array): boolean {
  let i = 0;
  if (startsWith(bytes, [0xef, 0xbb, 0xbf])) i = 3;
  while (i < bytes.length && i < 64 && (bytes[i] === 0x20 || bytes[i] === 0x09 || bytes[i] === 0x0a || bytes[i] === 0x0d)) i++;
  return bytes[i] === 0x3c; // "<"
}

/** Returns a reason string when the container is malformed, otherwise null. */
export function validateContainer(format: SniffedFormat, bytes: Uint8Array, limits: ContainerLimits): string | null {
  switch (format) {
    case "glb":
      return validateGlb(bytes);
    case "usdz":
      return validateZip(bytes, { ...limits, usdz: true });
    case "zip":
      return validateZip(bytes, { ...limits, usdz: false });
    case "pdf":
      return validatePdf(bytes);
    case "hdr":
      return bytes.length < 64 ? "The HDR file is truncated." : null;
    case "ktx2":
      return bytes.length < 80 ? "The KTX2 file is truncated." : null;
    default:
      return null; // Images are fully decoded and re-encoded by sharp.
  }
}

function validateGlb(bytes: Uint8Array): string | null {
  if (bytes.length < 20) return "The GLB file is truncated.";
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(4, true) !== 2) return "Only glTF 2.0 binary files are accepted.";
  if (view.getUint32(8, true) !== bytes.length) return "The GLB header length does not match the file size.";
  const jsonLength = view.getUint32(12, true);
  if (view.getUint32(16, true) !== 0x4e4f534a) return "The GLB file does not start with a JSON chunk.";
  if (jsonLength === 0 || 20 + jsonLength > bytes.length) return "The GLB JSON chunk is malformed.";
  try {
    const json: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(20, 20 + jsonLength)));
    const version = typeof json === "object" && json !== null && "asset" in json && typeof json.asset === "object" && json.asset !== null && "version" in json.asset ? json.asset.version : undefined;
    if (version !== "2.0") return "The GLB asset version is not 2.0.";
  } catch {
    return "The GLB JSON chunk is not valid JSON.";
  }
  return null;
}

function validatePdf(bytes: Uint8Array): string | null {
  // Malware scanning arrives in v1.x (§7.7); until then only staff upload PDFs, and PDFs
  // carrying active content are refused outright.
  const text = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString("latin1");
  if (!text.slice(-2048).includes("%%EOF")) return "The PDF file is truncated.";
  if (/\/(JavaScript|JS|Launch|EmbeddedFile|RichMedia|XFA)\b/.test(text)) return "PDFs with scripts, launch actions, embedded files or forms are not accepted.";
  return null;
}

type ZipOptions = ContainerLimits & { usdz: boolean };

const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;
const MAX_COMPRESSION_RATIO = 200;

function validateZip(bytes: Uint8Array, options: ZipOptions): string | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const label = options.usdz ? "USDZ" : "archive";
  // End of central directory: 22 bytes plus a comment of up to 65 535 bytes.
  let eocd = -1;
  for (let offset = bytes.length - 22; offset >= Math.max(0, bytes.length - 22 - 0xffff); offset--) {
    if (view.getUint32(offset, true) === EOCD_SIGNATURE) {
      eocd = offset;
      break;
    }
  }
  if (eocd < 0) return `The ${label} is not a complete zip file.`;
  const entries = view.getUint16(eocd + 10, true);
  const directorySize = view.getUint32(eocd + 12, true);
  const directoryOffset = view.getUint32(eocd + 16, true);
  if (entries === 0xffff || directorySize === 0xffffffff || directoryOffset === 0xffffffff) return `Zip64 ${label}s are not accepted yet.`;
  if (view.getUint16(eocd + 4, true) !== 0 || view.getUint16(eocd + 8, true) !== entries) return `Multi-part ${label}s are not accepted.`;
  if (entries === 0) return `The ${label} is empty.`;
  if (entries > options.maxEntries) return `The ${label} has too many entries.`;
  if (directoryOffset + directorySize > eocd) return `The ${label}'s central directory is malformed.`;

  let offset = directoryOffset;
  let totalUncompressed = 0;
  let totalCompressed = 0;
  for (let index = 0; index < entries; index++) {
    if (offset + 46 > eocd || view.getUint32(offset, true) !== CENTRAL_SIGNATURE) return `The ${label}'s central directory is malformed.`;
    const flags = view.getUint16(offset + 8, true);
    const method = view.getUint16(offset + 10, true);
    const compressed = view.getUint32(offset + 20, true);
    const uncompressed = view.getUint32(offset + 24, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true);
    if (offset + 46 + nameLength > eocd) return `The ${label}'s central directory is malformed.`;
    const name = new TextDecoder("utf-8").decode(bytes.subarray(offset + 46, offset + 46 + nameLength));

    if (flags & 0x1) return `Encrypted ${label}s are not accepted.`;
    if (!isSafeEntryName(name)) return `The ${label} contains an unsafe path: entries must be relative and must not contain "..".`;
    if (options.usdz && method !== 0) return "USDZ entries must be stored uncompressed.";
    if (!options.usdz && method !== 0 && method !== 8) return "Archive entries must be stored or deflated.";
    if (compressed === 0xffffffff || uncompressed === 0xffffffff || localOffset === 0xffffffff) return `Zip64 ${label}s are not accepted yet.`;
    if (localOffset + 30 > bytes.length || view.getUint32(localOffset, true) !== LOCAL_SIGNATURE) return `The ${label} has a malformed entry.`;
    if (localOffset + 30 + compressed > bytes.length) return `The ${label} has a truncated entry.`;
    if (options.usdz && index === 0 && !/\.(usda|usdc|usd)$/i.test(name)) return "The first USDZ entry must be a USD layer (.usda, .usdc or .usd).";

    totalUncompressed += uncompressed;
    totalCompressed += compressed;
    if (totalUncompressed > options.maxUncompressedBytes) return `The ${label}'s uncompressed size is too large.`;
    offset += 46 + nameLength + extraLength + commentLength;
  }
  if (totalUncompressed > Math.max(totalCompressed, 1) * MAX_COMPRESSION_RATIO) return `The ${label}'s compression ratio is suspicious.`;
  return null;
}

function isSafeEntryName(name: string): boolean {
  if (name.length === 0 || name.length > 1024) return false;
  if (name.startsWith("/") || name.includes("\\") || name.includes("\0") || /^[a-zA-Z]:/.test(name)) return false;
  return !name.split("/").some((segment) => segment === "..");
}
