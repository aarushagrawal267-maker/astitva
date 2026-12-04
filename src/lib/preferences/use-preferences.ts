"use client";

import { useCallback, useSyncExternalStore } from "react";
import { motionSource, resolveMotion, type MotionPolicy, type MotionSource } from "./resolve";
import { DEFAULT_PREFERENCES, type ViewingPreferences } from "./schema";
import { readPreferences, readSignals, resetPreferences, subscribePreferences, updatePreference } from "./store";

const serverPreferences = () => DEFAULT_PREFERENCES;

export interface UsePreferences {
  preferences: ViewingPreferences;
  setPreference: <K extends keyof ViewingPreferences>(key: K, value: ViewingPreferences[K]) => void;
  reset: () => void;
}

/** The visitor's stored viewing preferences (§4.14). Server render and hydration use the defaults. */
export function usePreferences(): UsePreferences {
  const preferences = useSyncExternalStore(subscribePreferences, readPreferences, serverPreferences);
  const setPreference = useCallback(<K extends keyof ViewingPreferences>(key: K, value: ViewingPreferences[K]) => {
    updatePreference(key, value);
  }, []);
  const reset = useCallback(() => resetPreferences(), []);
  return { preferences, setPreference, reset };
}

const signalsKey = () => {
  const s = readSignals();
  return `${s.prefersReducedMotion ? 1 : 0}`;
};

/** Resolved motion and where it came from, for labels such as "Motion: Calm (from your device)". */
export function useMotionDescription(): { policy: MotionPolicy; source: MotionSource; preference: ViewingPreferences["motion"] } {
  const { preferences } = usePreferences();
  // Re-render when the OS setting flips.
  useSyncExternalStore(subscribePreferences, signalsKey, () => "0");
  const signals = readSignals();
  return {
    policy: resolveMotion(preferences, signals),
    source: motionSource(preferences, signals),
    preference: preferences.motion,
  };
}
