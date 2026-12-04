/**
 * Browser-side preference store: localStorage (every access in try/catch) + <html> attributes.
 * Safe to import anywhere; it touches `window` only when called.
 */
import { computeAttributes, DEFAULT_SIGNALS, type DeviceSignals } from "./resolve";
import {
  DEFAULT_PREFERENCES,
  parsePreferences,
  PREFERENCES_EVENT,
  PREFERENCES_STORAGE_KEY,
  type ViewingPreferences,
} from "./schema";

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";

interface NavigatorSignals {
  deviceMemory?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
}

export function readSignals(): DeviceSignals {
  if (typeof window === "undefined") return DEFAULT_SIGNALS;
  const nav = navigator as Navigator & NavigatorSignals;
  let prefersReducedMotion = false;
  try {
    prefersReducedMotion = window.matchMedia(REDUCED_QUERY).matches;
  } catch {
    /* matchMedia unavailable */
  }
  return {
    prefersReducedMotion,
    webgl2: typeof window.WebGL2RenderingContext !== "undefined",
    deviceMemory: nav.deviceMemory,
    saveData: Boolean(nav.connection?.saveData),
    effectiveType: nav.connection?.effectiveType,
  };
}

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
  } catch {
    return null;
  }
}

let cachedRaw: string | null | undefined;
let cachedPrefs: ViewingPreferences = DEFAULT_PREFERENCES;
/** Holds the choice for this page view when storage is unavailable (private mode, blocked storage). */
let memory: ViewingPreferences | null = null;

/** Stable snapshot (same object until storage changes) for useSyncExternalStore. */
export function readPreferences(): ViewingPreferences {
  if (typeof window === "undefined") return DEFAULT_PREFERENCES;
  const raw = readRaw();
  if (raw === null && memory) return memory;
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedPrefs = raw === null ? DEFAULT_PREFERENCES : parsePreferences(raw);
  }
  return cachedPrefs;
}

/** Re-applies the preference attributes to <html> (also after React's dev Strict Mode remount). */
export function applyPreferences(prefs: ViewingPreferences = readPreferences(), signals: DeviceSignals = readSignals()): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.setAttribute("data-js", "");
  for (const [name, value] of Object.entries(computeAttributes(prefs, signals))) root.setAttribute(name, value);
}

/** Persists the choice (best effort), re-applies attributes and notifies subscribers in this tab. */
export function writePreferences(next: ViewingPreferences): void {
  memory = null;
  try {
    window.localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* Private mode or blocked storage: the choice still applies for this page view. */
    memory = next;
  }
  applyPreferences(readPreferences());
  window.dispatchEvent(new Event(PREFERENCES_EVENT));
}

export function updatePreference<K extends keyof ViewingPreferences>(key: K, value: ViewingPreferences[K]): void {
  writePreferences({ ...readPreferences(), [key]: value });
}

export function resetPreferences(): void {
  try {
    window.localStorage.removeItem(PREFERENCES_STORAGE_KEY);
  } catch {
    /* ignore */
  }
  cachedRaw = undefined;
  memory = null;
  applyPreferences(DEFAULT_PREFERENCES);
  window.dispatchEvent(new Event(PREFERENCES_EVENT));
}

/** Subscribes to changes from this tab, other tabs and the OS reduced-motion setting. */
export function subscribePreferences(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === PREFERENCES_STORAGE_KEY) {
      applyPreferences();
      onChange();
    }
  };
  const onMedia = () => {
    applyPreferences();
    onChange();
  };
  let mql: MediaQueryList | null = null;
  try {
    mql = window.matchMedia(REDUCED_QUERY);
    mql.addEventListener("change", onMedia);
  } catch {
    mql = null;
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener(PREFERENCES_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(PREFERENCES_EVENT, onChange);
    mql?.removeEventListener("change", onMedia);
  };
}
