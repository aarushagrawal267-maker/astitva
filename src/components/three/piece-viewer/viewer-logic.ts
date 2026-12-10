/**
 * Pure rules of the piece-page viewer (§5A.2.2a, §5B.7 View in 3D, §4.11). Import-free on purpose:
 * the component and scripts/3d/render-stills.mjs (which renders the poster with the same framing)
 * both read it, so poster and first live frame agree.
 */

export type DisplayType = "FIGURE" | "VESSEL" | "FLAT";

export interface OrbitLimits {
  /** Polar angle from straight above, degrees (88° is just above the horizon: never from beneath). */
  minPolarDeg: number;
  maxPolarDeg: number;
  defaultPolarDeg: number;
}

/** Orbit limits from `displayType` data, never component code (§5A.2.2a, §6.9.1). */
export function orbitLimits(displayType: DisplayType, isSacred: boolean): OrbitLimits {
  if (isSacred) return { minPolarDeg: 80, maxPolarDeg: 88, defaultPolarDeg: 86 };
  switch (displayType) {
    case "FIGURE":
      return { minPolarDeg: 65, maxPolarDeg: 88, defaultPolarDeg: 80 };
    case "VESSEL":
      return { minPolarDeg: 40, maxPolarDeg: 88, defaultPolarDeg: 72 };
    case "FLAT":
      return { minPolarDeg: 10, maxPolarDeg: 80, defaultPolarDeg: 35 };
  }
}

export interface StageFramingInput {
  pieceHeightM: number;
  pieceRadiusM: number;
  /** Height of the display stand's top above the GLB origin (0 for a piece-only file). */
  standTopM: number;
  standDiameterM: number;
  /** Frame aspect, width / height (the gallery plate is 4:5 = 0.8). */
  aspect: number;
  polarDeg: number;
  /** Frame height over the piece's apparent height (1.3 by default: a tight still). */
  marginV?: number;
  /** Frame width over the piece's width (1.18 by default). */
  marginH?: number;
}

/**
 * The piece page's live stage: the piece fills about 60% of the frame height and never more than about
 * 70% of its width (§5A.2.2a "40–65% of the frame height"), leaving room for the controls.
 */
export const PIECE_STAGE_MARGINS = { marginV: 1.65, marginH: 1.45 } as const;

export interface StageFraming {
  /** model-viewer camera-target y (m). */
  targetY: number;
  /** Camera distance (m) at zoom 1.0. */
  radiusM: number;
  /** Vertical field of view (deg). */
  fovDeg: number;
  polarDeg: number;
}

/** Field of view used by every piece stage: a moderate lens, no wide-angle distortion. */
export const STAGE_FOV_DEG = 28;

/**
 * A fixed camera looking at the piece on its stand (§5B.7 staging): the whole stand stays in frame
 * with a margin and the piece sits a little above centre. The distance is the larger of the fits for
 * height and for width at this aspect.
 */
export function stageFraming(i: StageFramingInput): StageFraming {
  const fov = STAGE_FOV_DEG;
  const halfV = Math.tan(((fov / 2) * Math.PI) / 180);
  const halfH = halfV * i.aspect;
  const total = i.standTopM + i.pieceHeightM;
  const width = Math.max(i.standDiameterM, i.pieceRadiusM * 2);
  const marginV = i.marginV ?? 1.3;
  const marginH = i.marginH ?? 1.18;
  const elevation = ((90 - i.polarDeg) * Math.PI) / 180;
  // Vertical extent seen by a camera above the horizon: the height foreshortened plus the top's depth.
  const apparentH = total * Math.cos(elevation) + width * Math.sin(elevation);
  const rV = (apparentH * marginV) / 2 / halfV;
  const rH = (width * marginH) / 2 / halfH;
  const radiusM = Math.max(rV, rH, 0.2);
  const targetY = i.standTopM * 0.55 + i.pieceHeightM * 0.42;
  return { targetY: round(targetY, 4), radiusM: round(radiusM, 4), fovDeg: fov, polarDeg: i.polarDeg };
}

/** model-viewer `camera-orbit` value. */
export function cameraOrbit(thetaDeg: number, polarDeg: number, radiusM: number): string {
  return `${round(thetaDeg, 3)}deg ${round(polarDeg, 3)}deg ${round(radiusM, 4)}m`;
}

/** model-viewer `orientation` (roll, pitch, yaw): the piece turns about its vertical axis only. */
export function orientation(yawDeg: number): string {
  return `0deg 0deg ${round(yawDeg, 3)}deg`;
}

/* ----------------------------------------------------------------- zoom */

/** Zoom runs 1.0–2.0× by camera dolly; the limit is set per model so texels never exceed pixels. */
export const ZOOM = { min: 1, max: 2, step: 0.25 } as const;

export function clampZoom(z: number, maxZoom: number = ZOOM.max): number {
  return Math.min(Math.min(ZOOM.max, maxZoom), Math.max(ZOOM.min, z));
}

/* ----------------------------------------------------------------- turning */

export const TURN = {
  /** Turn left / Turn right buttons: 45° per press, 400 ms (`camera-turn-piece`), a cut under Calm. */
  buttonStepDeg: 45,
  /** Arrow keys and the angle slider: 15°; Shift on the slider: 90°. */
  keyStepDeg: 15,
  sliderShiftStepDeg: 90,
  /** A full-width drag turns 180°. */
  fullWidthDragDeg: 180,
  /** The first 8 px lock the axis: within 30° of horizontal turns, otherwise the page scrolls. */
  axisLockPx: 8,
  axisLockMaxDeg: 30,
  /** Sacred figures: 0.6× sensitivity, no inertia, a 120°/s cap, and ±90° unless allowFullRotation. */
  sacredSensitivity: 0.6,
  sacredMaxDegPerSec: 120,
  sacredLimitDeg: 90,
} as const;

export type AxisLock = "turn" | "scroll" | null;

/** Decides the drag axis once the pointer has moved `axisLockPx`. */
export function lockAxis(dx: number, dy: number): AxisLock {
  if (Math.hypot(dx, dy) < TURN.axisLockPx) return null;
  const angle = (Math.atan2(Math.abs(dy), Math.abs(dx)) * 180) / Math.PI;
  return angle <= TURN.axisLockMaxDeg ? "turn" : "scroll";
}

/** Degrees of yaw for a horizontal drag of `dxPx` across a stage `widthPx` wide. */
export function dragDegrees(dxPx: number, widthPx: number, isSacred: boolean): number {
  if (widthPx <= 0) return 0;
  return (dxPx / widthPx) * TURN.fullWidthDragDeg * (isSacred ? TURN.sacredSensitivity : 1);
}

/** Applies the reverent limits: sacred figures without `allowFullRotation` stay within ±90° of the front. */
export function clampYaw(yawDeg: number, isSacred: boolean, allowFullRotation: boolean): number {
  if (!isSacred || allowFullRotation) return yawDeg;
  return Math.max(-TURN.sacredLimitDeg, Math.min(TURN.sacredLimitDeg, yawDeg));
}

/** Angle-track value text: "Front", "Front-left 30°", "Back", … (Left is +90°: the piece turned to show its left). */
export function angleLabel(deg: number): string {
  const d = ((Math.round(deg) % 360) + 360) % 360;
  const names = ["Front", "Left", "Back", "Right"] as const;
  const exact = d % 90 === 0 ? names[d / 90] : undefined;
  if (exact) return exact;
  const lower = names[Math.floor(d / 90) % 4] ?? "Front";
  const upper = names[(Math.floor(d / 90) + 1) % 4] ?? "Front";
  return `${d}°, between ${lower} and ${upper}`;
}

/* ----------------------------------------------------------- slow turn */

export const SLOW_TURN = {
  delayMs: 3000,
  degPerSecond: 11,
  /** One revolution, ending at the front. */
  revolutionMs: (360 / 11) * 1000,
} as const;

export interface SlowTurnInput {
  motion: "full" | "lite" | "reduced";
  isSacred: boolean;
  saveData: boolean;
  /** The slow turn already ran (or was stopped) in this page view. */
  alreadyRan: boolean;
  /** The visitor has already interacted with the stage. */
  interacted: boolean;
}

/** One revolution after 3 s, only once, never under Calm / reduced motion, Save-Data or for sacred figures. */
export function slowTurnAllowed(i: SlowTurnInput): boolean {
  return i.motion !== "reduced" && !i.isSacred && !i.saveData && !i.alreadyRan && !i.interacted;
}

/** Yaw during the slow turn, `elapsedMs` after it started from `startYaw`; null once complete. */
export function slowTurnYaw(startYaw: number, elapsedMs: number): number | null {
  if (elapsedMs >= SLOW_TURN.revolutionMs) return null;
  return startYaw + (elapsedMs / 1000) * SLOW_TURN.degPerSecond;
}

/* ---------------------------------------------------------- loading rules */

export const LOADING = {
  /** The hairline appears only if loading takes 250 ms or more. */
  showProgressAfterMs: 250,
  /** Real bytes ("1.6 of 2.4 MB") appear after 1.5 s. */
  showBytesAfterMs: 1500,
  /** No progress for 8 s: fall back. */
  stallMs: 8000,
  /** Slow but steady for 15 s: offer "Turn the 360° view instead" without cancelling. */
  slowHintMs: 15000,
  /** Model released 60 s after leaving the 3D tab. */
  releaseAfterMs: 60000,
} as const;

/* ---------------------------------------------------------------- labels */

/** "impression": a model built from a single photograph of the piece (content's `modelIsImpression`). */
export type ModelLabelKind = "representative" | "exact-scan" | "impression";

/** The honesty line for a model or 360° set built from a photograph; the same words as the content layer's. */
export const IMPRESSION_HONESTY_LABEL = "3D impression from photograph — not a scan of the piece";

/** Honesty label text (§5A.5.4, §5B.7). Components never compose labels themselves. */
export function honestyLabel(kind: ModelLabelKind, scannedOn?: string): string {
  if (kind === "impression") return IMPRESSION_HONESTY_LABEL;
  if (kind === "exact-scan") return scannedOn ? `3D scan of this exact piece · scanned ${scannedOn}` : "3D scan of this exact piece";
  return "Representative 3D model of this design — your piece is made by hand and will differ";
}

/** The in-frame chip (§4.11): "Representative model" / "Scan of this piece". */
export function honestyChip(kind: ModelLabelKind): string {
  if (kind === "impression") return "Impression from photograph";
  return kind === "exact-scan" ? "Scan of this piece" : "Representative model";
}

/** "Placed at its true size — 16 cm tall. Colours may differ in daylight." and the variants (§5A.2.3a). */
export function arLine(opts: { heightCm: number; placement: "floor" | "wall"; isSacred: boolean }): string {
  if (opts.isSacred) return "Best seen on a raised table or shelf";
  if (opts.placement === "wall") return "Hung at its true size on your wall.";
  return `Placed at its true size — ${Math.round(opts.heightCm)} cm tall. Colours may differ in daylight.`;
}

function round(n: number, places: number): number {
  const f = 10 ** places;
  return Math.round(n * f) / f;
}
