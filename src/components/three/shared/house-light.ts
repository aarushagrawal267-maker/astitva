/**
 * House Light (§5A.5.5, §5B.8): one light for photograph, poster, viewer and room. These are the
 * light-state constants the 3D layer reads instead of literals (§6.9.1 colour). Colours come from the
 * token export or from a colour temperature; there are no hex literals in 3D code.
 *
 * Import-free (pure maths) so it is shared by model-viewer, R3F and Node render scripts.
 */
export type HouseLight = "daylight" | "lamp";

export const HOUSE_LIGHT = {
  /** Khronos PBR Neutral tone mapping everywhere; exposure fixed, never automatic. */
  toneMapping: "neutral",
  exposure: { daylight: 1.0, lamp: 0.9 },
  /**
   * The one shared architecture uniform: 1.0 at the establishing view, 0.65 when the lamp is brought
   * to a piece stop, 0.3 under "See in daylight" (the lightmap multiplier).
   */
  roomGain: { establishing: 1.0, lampStop: 0.65, daylight: 0.3 },
  /** Environment (IBL) intensity on the piece: lamp-light probe versus the daylight probe. */
  pieceEnvironment: { lamp: 0.55, daylight: 1.0 },
  /** The single pre-created display spot: 4000–4500 K, no shadows, at most +15% luminance on the piece. */
  spot: { kelvin: 4300, maxBoost: 0.15 },
  /** Brass deepak on the jaali sill, about 1900 K, a static glow (never flickers). */
  diya: { kelvin: 1900 },
  /** Late golden-hour key through the jaali (surroundings 2700–3200 K). */
  sun: { kelvin: 3100, elevationDeg: 20 },
  /** Daylight probe / poster grade (about 5000 K). */
  daylight: { kelvin: 5000 },
  /** "See in daylight" crossfade (instant under Calm). */
  daylightCrossfadeMs: 600,
  /** Lamp-pool hand-off between stops: old pool out over 300 ms, new pool rises from 70% of the move over 600 ms. */
  lampPool: { outMs: 300, inMs: 600, inStartsAt: 0.7 },
} as const;

/**
 * Colour temperature → linear-light RGB, normalised so the brightest channel is 1. Tanner Helland's
 * fit of the Planckian locus (valid 1000–40000 K) evaluated in sRGB, then linearised.
 */
export function kelvinToLinearRgb(kelvin: number): [number, number, number] {
  const t = Math.min(40000, Math.max(1000, kelvin)) / 100;
  let r: number;
  let g: number;
  let b: number;
  if (t <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(t) - 161.1195681661;
    b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * (t - 60) ** -0.1332047592;
    g = 288.1221695283 * (t - 60) ** -0.0755148492;
    b = 255;
  }
  const lin = [r, g, b].map((c) => {
    const s = Math.min(255, Math.max(0, c)) / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const max = Math.max(...lin);
  return lin.map((c) => c / max) as [number, number, number];
}

/** Linear interpolation of the room gain while "See in daylight" eases (t in 0..1). */
export function mix(a: number, b: number, t: number): number {
  const k = Math.min(1, Math.max(0, t));
  return a + (b - a) * k;
}
