import "server-only";
import sharp, { type Metadata as SharpMetadata } from "sharp";

// Image ingest (§7.7 step 4, §6.6 media pipeline, §17.2). Every uploaded image is decoded and
// re-encoded; nothing from the uploaded file is copied through:
//   1. rotated upright by its EXIF orientation, then
//   2. converted to sRGB and written with NO metadata at all (EXIF, GPS, XMP, IPTC, ICC,
//      comments) - sharp writes none unless asked, and we never ask;
//   3. stored as the house master: JPEG (quality 92, 4:4:4, mozjpeg) for opaque images, PNG
//      (lossless) for images with transparency. AVIF/WebP delivery renditions are produced at
//      the CDN (§6.6, §7.7 "Delivery"), so the master stays a universally decodable format.
// It records width, height, the average sRGB colour (`dominantColor`, painted as the image's
// ground, §8.5) and a pre-blurred LQIP data URI of 1.5 KB or less (§6.6).

/** Decompression-bomb guard: 120 megapixels comfortably covers 2400-8000 px masters. */
export const MAX_INPUT_PIXELS = 120_000_000;
const LQIP_MAX_BYTES = 1536;

export type ImageFacts = {
  width: number;
  height: number;
  dominantColor: string;
  lqip: string | null;
};

export type ProcessedImage = ImageFacts & {
  bytes: Uint8Array;
  extension: "jpg" | "png";
  mimeType: "image/jpeg" | "image/png";
};

export class ImageDecodeError extends Error {}

export async function processImage(input: Uint8Array): Promise<ProcessedImage> {
  let metadata: SharpMetadata;
  try {
    metadata = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" }).metadata();
  } catch {
    throw new ImageDecodeError("The image could not be read.");
  }
  if (!metadata.width || !metadata.height) throw new ImageDecodeError("The image has no dimensions.");
  const hasAlpha = metadata.hasAlpha === true && (await alphaIsUsed(input));

  const pipeline = sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error", animated: false }).autoOrient().toColourspace("srgb");
  let output: Buffer;
  try {
    output = hasAlpha
      ? await pipeline.png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer()
      : await pipeline.flatten({ background: "#ffffff" }).jpeg({ quality: 92, chromaSubsampling: "4:4:4", mozjpeg: true }).toBuffer();
  } catch {
    throw new ImageDecodeError("The image could not be re-encoded.");
  }

  return {
    bytes: new Uint8Array(output.buffer, output.byteOffset, output.byteLength),
    extension: hasAlpha ? "png" : "jpg",
    mimeType: hasAlpha ? "image/png" : "image/jpeg",
    ...(await inspectImage(output)),
  };
}

/**
 * Dimensions, average colour and LQIP of an image without re-encoding it. Used for server-made
 * images (renders) that never carried camera metadata, and for the re-encoded master above.
 */
export async function inspectImage(input: Uint8Array): Promise<ImageFacts> {
  try {
    const image = sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" });
    const [info, stats] = await Promise.all([image.metadata(), image.stats()]);
    if (!info.width || !info.height) throw new ImageDecodeError("The image has no dimensions.");
    const [r, g, b] = [0, 1, 2].map((channel) => Math.round(stats.channels[channel]?.mean ?? stats.channels[0]?.mean ?? 0));
    const width = info.autoOrient.width;
    const height = info.autoOrient.height;
    return { width, height, dominantColor: toHex(r ?? 0, g ?? 0, b ?? 0), lqip: await makeLqip(input) };
  } catch (error) {
    if (error instanceof ImageDecodeError) throw error;
    throw new ImageDecodeError("The image could not be read.");
  }
}

async function alphaIsUsed(input: Uint8Array): Promise<boolean> {
  try {
    const stats = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS }).stats();
    return !stats.isOpaque;
  } catch {
    return true;
  }
}

async function makeLqip(master: Uint8Array): Promise<string | null> {
  for (const width of [24, 16, 12]) {
    const tiny = await sharp(master, { limitInputPixels: MAX_INPUT_PIXELS }).autoOrient().resize({ width, withoutEnlargement: true }).blur(1).webp({ quality: 40 }).toBuffer();
    const uri = `data:image/webp;base64,${tiny.toString("base64")}`;
    if (uri.length <= LQIP_MAX_BYTES) return uri;
  }
  return null;
}

function toHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((value) => Math.min(255, Math.max(0, value)).toString(16).padStart(2, "0")).join("")}`;
}
