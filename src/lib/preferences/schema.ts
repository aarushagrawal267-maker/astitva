/**
 * Viewing preferences (§4.14). Stored in localStorage under one key, applied before first paint by the
 * inline head script (§6.14). Never a server cookie, so routes stay static or ISR.
 *
 * Validated by hand, not with zod: this module is in every page's client bundle (the preferences
 * sync and controls), and the zod runtime is too heavy for six enum fields. zod stays in the forms.
 */

export const PREFERENCES_STORAGE_KEY = "astitva.prefs";
/** Fired on `window` when the preferences change in this tab. */
export const PREFERENCES_EVENT = "astitva:preferences";

export const motionPreferences = ["system", "calm", "full"] as const;
export const filmsPreferences = ["play", "stills"] as const;
export const threeDPreferences = ["load", "ask", "photographs"] as const;
export const captionsPreferences = ["on", "off"] as const;
export const captionSizes = ["s", "m", "l"] as const;
export const shortcutsPreferences = ["on", "off"] as const;

export type MotionPreference = (typeof motionPreferences)[number];
export type FilmsPreference = (typeof filmsPreferences)[number];
export type ThreeDPreference = (typeof threeDPreferences)[number];
export type CaptionsPreference = (typeof captionsPreferences)[number];
export type CaptionSize = (typeof captionSizes)[number];
export type ShortcutsPreference = (typeof shortcutsPreferences)[number];

export interface ViewingPreferences {
  motion: MotionPreference;
  films: FilmsPreference;
  threeD: ThreeDPreference;
  captions: CaptionsPreference;
  captionSize: CaptionSize;
  shortcuts: ShortcutsPreference;
}

export const DEFAULT_PREFERENCES: Readonly<ViewingPreferences> = Object.freeze({
  motion: "system",
  films: "play",
  threeD: "load",
  captions: "on",
  captionSize: "m",
  shortcuts: "on",
});

/** The allowed values of each field. */
const allowed: { readonly [K in keyof ViewingPreferences]: readonly ViewingPreferences[K][] } = {
  motion: motionPreferences,
  films: filmsPreferences,
  threeD: threeDPreferences,
  captions: captionsPreferences,
  captionSize: captionSizes,
  shortcuts: shortcutsPreferences,
};

function pick<K extends keyof ViewingPreferences>(source: Record<string, unknown>, key: K): ViewingPreferences[K] {
  const value = source[key];
  return (allowed[key] as readonly unknown[]).includes(value) ? (value as ViewingPreferences[K]) : DEFAULT_PREFERENCES[key];
}

/** Parses whatever is in storage (string, object, garbage) into complete preferences. Each field falls
 * back to its default on its own, so one bad value never resets the others. */
export function parsePreferences(raw: unknown): ViewingPreferences {
  let value: unknown = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      value = {};
    }
  }
  const source = (typeof value === "object" && value !== null && !Array.isArray(value) ? value : {}) as Record<string, unknown>;
  return {
    motion: pick(source, "motion"),
    films: pick(source, "films"),
    threeD: pick(source, "threeD"),
    captions: pick(source, "captions"),
    captionSize: pick(source, "captionSize"),
    shortcuts: pick(source, "shortcuts"),
  };
}
