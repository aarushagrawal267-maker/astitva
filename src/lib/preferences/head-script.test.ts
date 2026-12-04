/**
 * The inline head script (§6.14) must agree with resolve.ts for every combination of stored
 * preferences and device signals, survive blocked storage, and stay under 1 KB.
 */
import { describe, expect, it } from "vitest";
import { CURRENCY_COOKIE, GRID_KEY, INTRO_SEEN_KEY, INTRO_SESSION_KEY, PREFERENCES_HEAD_SCRIPT } from "./head-script";
import { computeAttributes, type DeviceSignals } from "./resolve";
import { DEFAULT_PREFERENCES, parsePreferences, PREFERENCES_STORAGE_KEY, type ViewingPreferences } from "./schema";

interface Env {
  stored?: Record<string, string>;
  session?: Record<string, string>;
  storageThrows?: boolean;
  signals: DeviceSignals;
  cookie?: string;
}

const run = new Function(
  "document",
  "navigator",
  "window",
  "localStorage",
  "sessionStorage",
  "matchMedia",
  PREFERENCES_HEAD_SCRIPT,
) as (...args: unknown[]) => void;

function storage(values: Record<string, string>, throws: boolean) {
  return {
    getItem(key: string) {
      if (throws) throw new Error("SecurityError");
      return values[key] ?? null;
    },
  };
}

function execute(env: Env): Record<string, string> {
  const attrs: Record<string, string> = {};
  const documentElement = { setAttribute: (k: string, v: string) => (attrs[k] = v) };
  const s = env.signals;
  const connection: Record<string, unknown> = {};
  if (s.saveData) connection["saveData"] = true;
  if (s.effectiveType) connection["effectiveType"] = s.effectiveType;
  const navigator = { deviceMemory: s.deviceMemory, connection };
  const win = s.webgl2 ? { WebGL2RenderingContext: function WebGL2RenderingContext() {} } : {};
  const throws = env.storageThrows ?? false;
  run(
    { documentElement, cookie: env.cookie ?? "" },
    navigator,
    win,
    storage(env.stored ?? {}, throws),
    storage(env.session ?? {}, throws),
    () => ({ matches: s.prefersReducedMotion }),
  );
  return attrs;
}

const pick = (a: Record<string, string>) => ({
  "data-motion": a["data-motion"],
  "data-tier": a["data-tier"],
  "data-films": a["data-films"],
  "data-3d": a["data-3d"],
  "data-captions": a["data-captions"],
});

describe("PREFERENCES_HEAD_SCRIPT", () => {
  it("is at most 1 KB", () => {
    expect(new TextEncoder().encode(PREFERENCES_HEAD_SCRIPT).length).toBeLessThanOrEqual(1024);
  });

  it("agrees with computeAttributes for every preference and device combination", () => {
    let checked = 0;
    for (const motion of ["system", "calm", "full"] as const)
      for (const films of ["play", "stills"] as const)
        for (const threeD of ["load", "ask", "photographs"] as const)
          for (const captions of ["on", "off"] as const)
            for (const captionSize of ["s", "m", "l"] as const)
              for (const prefersReducedMotion of [false, true])
                for (const webgl2 of [true, false])
                  for (const deviceMemory of [undefined, 0.5, 1, 2, 4, 8])
                    for (const saveData of [false, true])
                      for (const effectiveType of [undefined, "slow-2g", "2g", "3g", "4g"]) {
                        const prefs: ViewingPreferences = { ...DEFAULT_PREFERENCES, motion, films, threeD, captions, captionSize };
                        const signals: DeviceSignals = { prefersReducedMotion, webgl2, deviceMemory, saveData, effectiveType };
                        const attrs = execute({ stored: { [PREFERENCES_STORAGE_KEY]: JSON.stringify(prefs) }, signals });
                        expect(pick(attrs)).toEqual(computeAttributes(prefs, signals));
                        checked++;
                      }
    expect(checked).toBe(3 * 2 * 3 * 2 * 3 * 2 * 2 * 6 * 2 * 5);
  });

  it("falls back to the defaults (and still marks data-js) when storage throws or holds garbage", () => {
    const signals: DeviceSignals = { prefersReducedMotion: true, webgl2: true, saveData: false };
    for (const env of [
      { storageThrows: true, signals },
      { stored: { [PREFERENCES_STORAGE_KEY]: "{not json" }, signals },
      { stored: { [PREFERENCES_STORAGE_KEY]: "null" }, signals },
    ] satisfies Env[]) {
      const attrs = execute(env);
      expect(attrs["data-js"]).toBe("");
      expect(pick(attrs)).toEqual(computeAttributes(DEFAULT_PREFERENCES, signals));
    }
  });

  it("treats unknown stored values field by field, like parsePreferences", () => {
    const signals: DeviceSignals = { prefersReducedMotion: false, webgl2: true, saveData: false };
    const raw = JSON.stringify({ motion: "calm", films: "sometimes", threeD: 3, captions: "off" });
    const attrs = execute({ stored: { [PREFERENCES_STORAGE_KEY]: raw }, signals });
    expect(pick(attrs)).toEqual(computeAttributes(parsePreferences(raw), signals));
  });

  it("Calm behaves exactly like prefers-reduced-motion; Full is never downgraded by the OS query", () => {
    const base: DeviceSignals = { prefersReducedMotion: false, webgl2: true, saveData: false };
    const calm = execute({ stored: { [PREFERENCES_STORAGE_KEY]: JSON.stringify({ motion: "calm" }) }, signals: base });
    const os = execute({ signals: { ...base, prefersReducedMotion: true } });
    expect(pick(calm)).toEqual(pick(os));
    expect(calm["data-motion"]).toBe("reduced");
    const full = execute({
      stored: { [PREFERENCES_STORAGE_KEY]: JSON.stringify({ motion: "full" }) },
      signals: { ...base, prefersReducedMotion: true },
    });
    expect(full["data-motion"]).toBe("full");
  });

  it("sets intro, grid and currency attributes", () => {
    const signals: DeviceSignals = { prefersReducedMotion: false, webgl2: true, saveData: false };
    expect(execute({ signals })["data-intro"]).toBe("first");
    expect(execute({ stored: { [INTRO_SEEN_KEY]: "1" }, signals })["data-intro"]).toBe("returning");
    expect(execute({ stored: { [INTRO_SEEN_KEY]: "1" }, session: { [INTRO_SESSION_KEY]: "1" }, signals })["data-intro"]).toBe("none");
    expect(execute({ storageThrows: true, signals })["data-intro"]).toBe("none");
    expect(execute({ stored: { [GRID_KEY]: "1" }, signals })["data-grid"]).toBe("1");
    expect(execute({ stored: { [GRID_KEY]: "7" }, signals })["data-grid"]).toBeUndefined();
    expect(execute({ signals, cookie: `a=b; ${CURRENCY_COOKIE}=USD; c=d` })["data-cur"]).toBe("USD");
    expect(execute({ signals, cookie: `${CURRENCY_COOKIE}=usd` })["data-cur"]).toBeUndefined();
  });
});
