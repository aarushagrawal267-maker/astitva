/**
 * 3D capability tiers (§5A.6, §5A.6a tiers, §6.9 item 3, §6.9.1, §6.14 tier mapping). Pure: the hook
 * (use3DCapability) gathers the signals on the client and calls `resolve3DCapability`.
 *
 * Tiers: `full` (T3 desktop at DPR ≤ 2 / T2 phones at DPR 1.75; GPU caps 400 / 250 MB), `lite` (T1,
 * DPR 1.5, 1024 px textures, 120 MB) and `fallback` (T0: SpinSet, then photographs; List view in the
 * room). Reduced motion and Calm never cause a fallback; they only set the motion policy.
 *
 * The gate says what happens before a download: `load` (on intent, as normal), `ask` (show "Load the
 * 3D model · [size]") or `none` (no 3D offered: no WebGL 2). Import-free on purpose.
 */

export type CapabilityTier = "full" | "lite" | "fallback";
export type RenderTier = "T3" | "T2" | "T1" | "T0";
export type CapabilityGate = "load" | "ask" | "none";
export type ThreeDPreference = "load" | "ask" | "photographs";
export type SessionChoice = "opt-in" | "opt-out";
export type MotionPolicy3D = "full" | "lite" | "reduced";

/** Values of the `3d_fallback_shown` analytics `reason` property (§5A.6), plus why a gate asks. */
export type CapabilityReason =
  | "no-webgl"
  | "memory"
  | "save-data"
  | "slow-connection"
  | "preference"
  | "session-opt-out"
  | "weak-gpu"
  | "no-compressed-textures"
  | "low-memory-tier"
  | "3g";

export interface GpuInfo {
  maxTextureSize: number;
  /** ASTC, BC7 (BPTC) and ETC2 support; without any of them 2048 px maps are never loaded. */
  compressed: { astc: boolean; bc7: boolean; etc2: boolean };
  /** Unmasked renderer string where the browser exposes it. */
  renderer?: string | undefined;
}

export interface CapabilitySignals {
  webgl2: boolean;
  /** navigator.deviceMemory (GiB: 0.25, 0.5, 1, 2, 4, 8); undefined where not reported (Safari). */
  deviceMemory?: number | undefined;
  /** navigator.connection.saveData or the server-read Save-Data client hint. */
  saveData: boolean;
  /** navigator.connection.effectiveType: "slow-2g" | "2g" | "3g" | "4g". */
  effectiveType?: string | undefined;
  /** Viewing preferences "3D" setting (html[data-3d]). */
  preference: ThreeDPreference;
  /** This visit's earlier choice (sessionStorage). */
  sessionChoice?: SessionChoice | undefined;
  gpu?: GpuInfo | undefined;
  /** Coarse primary pointer (phones, tablets). */
  mobile: boolean;
  ios: boolean;
  devicePixelRatio: number;
  /** html[data-tier] = "lite" from the first-idle probe (§6.8), if set. */
  htmlTierLite?: boolean | undefined;
}

export interface Capability {
  tier: CapabilityTier;
  renderTier: RenderTier;
  gate: CapabilityGate;
  /** Every reason that shaped the result, most decisive first. */
  reasons: CapabilityReason[];
  /** The tier used if the visitor opts in from an `ask` gate (never `fallback` unless no WebGL 2). */
  tierOnOptIn: CapabilityTier;
  /** Fixed device pixel ratio for the session (stepped down only at the next stop change). */
  dpr: number;
  /** Largest texture the layer should request (2048 / 1024; piece-page lite model uses 512). */
  maxTextureSize: 2048 | 1024;
  /** GPU memory budget, MB. */
  gpuMemoryBudgetMb: number;
  /** Piece pages use the lite model (512 px KTX2). */
  liteModel: boolean;
  /** Idle prefetch of 3D assets is allowed (full tier, Save-Data off, a 4G hint). */
  canPrefetch: boolean;
}

/** Known weak or software GPUs (short list per §5A.6a; extend from RUM data, never by guesswork). */
export const WEAK_GPU = /(swiftshader|llvmpipe|softpipe|microsoft basic render|mali-4\d\d|mali-t[67]\d\d|adreno \(tm\) [34]\d\d|powervr sgx|powervr rogue ge8)/i;

export function isSlowConnection(effectiveType: string | undefined): boolean {
  return effectiveType === "slow-2g" || effectiveType === "2g";
}

/** Tier from device signals only (no preference, no gate). */
function deviceTier(s: CapabilitySignals): { tier: CapabilityTier; reasons: CapabilityReason[] } {
  if (!s.webgl2) return { tier: "fallback", reasons: ["no-webgl"] };
  const reasons: CapabilityReason[] = [];
  if (s.deviceMemory !== undefined && s.deviceMemory < 2) return { tier: "fallback", reasons: ["memory"] };
  if (s.deviceMemory === 2) reasons.push("low-memory-tier");
  if (s.effectiveType === "3g") reasons.push("3g");
  if (s.gpu) {
    if (s.gpu.renderer && WEAK_GPU.test(s.gpu.renderer)) reasons.push("weak-gpu");
    if (!s.gpu.compressed.astc && !s.gpu.compressed.bc7 && !s.gpu.compressed.etc2) reasons.push("no-compressed-textures");
  }
  if (s.htmlTierLite) reasons.push("low-memory-tier");
  return { tier: reasons.length ? "lite" : "full", reasons: [...new Set(reasons)] };
}

function renderParams(tier: CapabilityTier, s: CapabilitySignals) {
  const dprIn = Number.isFinite(s.devicePixelRatio) && s.devicePixelRatio > 0 ? s.devicePixelRatio : 1;
  const noCompressed = s.gpu ? !s.gpu.compressed.astc && !s.gpu.compressed.bc7 && !s.gpu.compressed.etc2 : false;
  if (tier === "full") {
    const phone = s.mobile || s.ios;
    return {
      renderTier: (phone ? "T2" : "T3") as RenderTier,
      dpr: Math.min(dprIn, phone ? 1.75 : 2),
      gpuMemoryBudgetMb: phone ? 250 : 400,
      maxTextureSize: (noCompressed ? 1024 : 2048) as 2048 | 1024,
      liteModel: false,
    };
  }
  if (tier === "lite") {
    return { renderTier: "T1" as RenderTier, dpr: Math.min(dprIn, 1.5), gpuMemoryBudgetMb: 120, maxTextureSize: 1024 as const, liteModel: true };
  }
  return { renderTier: "T0" as RenderTier, dpr: 1, gpuMemoryBudgetMb: 0, maxTextureSize: 1024 as const, liteModel: true };
}

export function resolve3DCapability(s: CapabilitySignals): Capability {
  const device = deviceTier(s);
  const reasons: CapabilityReason[] = [...device.reasons];

  // No WebGL 2: nothing to opt into (§5A.6: "no WebGL 2 … offer no opt-in").
  if (!s.webgl2) {
    return { tier: "fallback", tierOnOptIn: "fallback", gate: "none", reasons, ...renderParams("fallback", s), canPrefetch: false };
  }

  // Constrained network or memory: fallback by default, with an explicit opt-in that states the size.
  const constrained: CapabilityReason[] = [];
  if (s.deviceMemory !== undefined && s.deviceMemory < 2) constrained.push("memory");
  if (s.saveData) constrained.push("save-data");
  if (isSlowConnection(s.effectiveType)) constrained.push("slow-connection");

  // A memory-constrained device that opts in still gets the lite path; slow networks get it too.
  const tierOnOptIn: CapabilityTier = constrained.length ? "lite" : device.tier === "fallback" ? "lite" : device.tier;

  let gate: CapabilityGate = "load";
  if (constrained.length) gate = "ask";
  if (s.preference === "ask" || s.preference === "photographs") {
    gate = "ask";
    reasons.push("preference");
  }
  if (s.sessionChoice === "opt-out") {
    gate = "ask";
    reasons.push("session-opt-out");
  }
  if (s.sessionChoice === "opt-in") gate = "load";

  for (const r of constrained) if (!reasons.includes(r)) reasons.unshift(r);

  const tier: CapabilityTier = gate === "load" ? tierOnOptIn : constrained.length ? "fallback" : device.tier;
  const params = renderParams(gate === "load" ? tierOnOptIn : tier, s);
  return {
    tier,
    tierOnOptIn,
    gate,
    reasons,
    ...params,
    canPrefetch: tier === "full" && gate === "load" && !s.saveData && s.effectiveType === "4g",
  };
}

/** sessionStorage key for this visit's opt-in / opt-out (§6.9 "Visitor's earlier choice"). */
export const SESSION_CHOICE_KEY = "astitva.3d";

export function parseSessionChoice(raw: string | null | undefined): SessionChoice | undefined {
  return raw === "opt-in" || raw === "opt-out" ? raw : undefined;
}

export function parsePreference(raw: string | null | undefined): ThreeDPreference {
  return raw === "ask" || raw === "photographs" ? raw : "load";
}

/** The motion policy as the 3D layer reads it (html[data-motion]); unknown values count as full. */
export function parseMotion(raw: string | null | undefined): MotionPolicy3D {
  return raw === "reduced" || raw === "lite" ? raw : "full";
}
