"use client";

import { useLayoutEffect } from "react";
import { applyPreferences, subscribePreferences } from "./store";

/**
 * Keeps <html> data attributes in step with stored preferences and the OS reduced-motion setting.
 * The inline head script sets them before first paint; this re-applies them after hydration (React's
 * dev Strict Mode remount resets <html> attributes) and whenever they change. Renders nothing.
 */
export function PreferencesSync(): null {
  useLayoutEffect(() => {
    applyPreferences();
    return subscribePreferences(() => {});
  }, []);
  return null;
}
