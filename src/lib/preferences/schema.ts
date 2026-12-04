/**
 * Viewing preferences (§4.14). Stored in localStorage under one key, applied before first paint by the
 * inline head script (§6.14). Never a server cookie, so routes stay static or ISR.
 */
import { z } from "zod";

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

/** Each field falls back to its default on its own, so one bad value never resets the others. */
export const viewingPreferencesSchema = z.object({
  motion: z.enum(motionPreferences).catch(DEFAULT_PREFERENCES.motion),
  films: z.enum(filmsPreferences).catch(DEFAULT_PREFERENCES.films),
  threeD: z.enum(threeDPreferences).catch(DEFAULT_PREFERENCES.threeD),
  captions: z.enum(captionsPreferences).catch(DEFAULT_PREFERENCES.captions),
  captionSize: z.enum(captionSizes).catch(DEFAULT_PREFERENCES.captionSize),
  shortcuts: z.enum(shortcutsPreferences).catch(DEFAULT_PREFERENCES.shortcuts),
});

/** Parses whatever is in storage (string, object, garbage) into complete preferences. */
export function parsePreferences(raw: unknown): ViewingPreferences {
  let value: unknown = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      value = {};
    }
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) value = {};
  return viewingPreferencesSchema.parse(value);
}
