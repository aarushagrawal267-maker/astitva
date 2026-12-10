"use client";

/**
 * Viewing preferences (§4.14): one panel, reachable from the footer, the header menu's accessibility
 * row, the mobile menu sheet, the Viewing Room "Controls" sheet and the film player. Choices apply at
 * once (no Save button) and persist in localStorage; the head script applies them before first paint.
 */
import { useId, type ReactNode } from "react";
import { usePreferences, useMotionDescription } from "@/lib/preferences/use-preferences";
import type { ViewingPreferences } from "@/lib/preferences/schema";
import { Button } from "./button";
import { Sheet, SheetContent, SheetTrigger } from "./sheet";

interface Option<V extends string> {
  value: V;
  label: string;
  hint?: string;
}

const motionOptions: Option<ViewingPreferences["motion"]>[] = [
  { value: "system", label: "Follow my device" },
  { value: "calm", label: "Calm", hint: "Movement becomes a short fade; nothing turns or drifts on its own." },
  { value: "full", label: "Full" },
];
const filmsOptions: Option<ViewingPreferences["films"]>[] = [
  { value: "play", label: "Play" },
  { value: "stills", label: "Stills", hint: "Films stay on their first frame, with a Play film control." },
];
const threeDOptions: Option<ViewingPreferences["threeD"]>[] = [
  { value: "load", label: "Load" },
  { value: "ask", label: "Ask first", hint: "Shows the file size before loading a model." },
  { value: "photographs", label: "Photographs" },
];
const captionOptions: Option<ViewingPreferences["captions"]>[] = [
  { value: "on", label: "On" },
  { value: "off", label: "Off" },
];
const captionSizeOptions: Option<ViewingPreferences["captionSize"]>[] = [
  { value: "s", label: "Small" },
  { value: "m", label: "Medium" },
  { value: "l", label: "Large" },
];
const shortcutOptions: Option<ViewingPreferences["shortcuts"]>[] = [
  { value: "on", label: "On" },
  { value: "off", label: "Off", hint: "Turns off “/” for search and single-key 3D shortcuts." },
];

function ChoiceGroup<K extends keyof ViewingPreferences>({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: ReactNode;
  name: K;
  options: Option<ViewingPreferences[K]>[];
  value: ViewingPreferences[K];
  onChange: (key: K, value: ViewingPreferences[K]) => void;
}) {
  const id = useId();
  return (
    <fieldset className="border-t border-line py-5">
      <legend className="type-h4 float-left mb-2 w-full">{legend}</legend>
      <div className="clear-left">
        {options.map((o) => (
          <label key={o.value} className="choice">
            <input
              type="radio"
              name={`${id}-${String(name)}`}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(name, o.value)}
            />
            <span>
              <span className="block">{o.label}</span>
              {o.hint ? <span className="type-small block text-text-muted">{o.hint}</span> : null}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const sourceText = { choice: "your choice", device: "from your device", default: "from your device" } as const;
const policyText = { full: "Full", lite: "Light", reduced: "Calm" } as const;

/** The preference controls themselves; embed in a sheet, the room's Controls sheet or a page. */
export function ViewingPreferencesPanel() {
  const { preferences, setPreference, reset } = usePreferences();
  const motion = useMotionDescription();
  return (
    <div className="text-text">
      <p className="type-small mb-2 text-text-muted" aria-live="polite">
        Motion: {policyText[motion.policy]} ({sourceText[motion.source]})
      </p>
      <ChoiceGroup legend="Motion" name="motion" options={motionOptions} value={preferences.motion} onChange={setPreference} />
      <ChoiceGroup legend="Films" name="films" options={filmsOptions} value={preferences.films} onChange={setPreference} />
      <ChoiceGroup legend="3D" name="threeD" options={threeDOptions} value={preferences.threeD} onChange={setPreference} />
      <ChoiceGroup legend="Captions" name="captions" options={captionOptions} value={preferences.captions} onChange={setPreference} />
      {preferences.captions === "on" ? (
        <ChoiceGroup legend="Caption size" name="captionSize" options={captionSizeOptions} value={preferences.captionSize} onChange={setPreference} />
      ) : null}
      <ChoiceGroup legend="Shortcuts" name="shortcuts" options={shortcutOptions} value={preferences.shortcuts} onChange={setPreference} />
      <div className="border-t border-line pt-5">
        <Button variant="text" onClick={reset}>
          Restore the defaults
        </Button>
      </div>
    </div>
  );
}

/** A trigger plus the panel in a side sheet. */
export function ViewingPreferencesSheet({ trigger }: { trigger?: ReactNode }) {
  return (
    <Sheet>
      <SheetTrigger asChild>{trigger ?? <Button variant="text">Viewing preferences</Button>}</SheetTrigger>
      <SheetContent title="Viewing preferences" description="Saved on this device only." side="right">
        <ViewingPreferencesPanel />
      </SheetContent>
    </Sheet>
  );
}
