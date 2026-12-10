"use client";

/**
 * Interactive specimens for /lab/design: dialogs, sheets, toasts, form states, chips and the motion
 * tokens under the current policy. Lab-only; nothing here is imported by product pages.
 */
import { useState, type CSSProperties, type FormEvent } from "react";
import {
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogClose,
  DialogContent,
  DialogTrigger,
  Field,
  Input,
  Select,
  Sheet,
  SheetContent,
  SheetTrigger,
  Textarea,
  useToast,
} from "@/components/ui";
import { useMotionPolicy } from "@/lib/motion";
import { motion, type MotionTokenName } from "@/styles/tokens";

export function OverlaySpecimens() {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="secondary">Open a dialog</Button>
        </DialogTrigger>
        <DialogContent title="Remove from your list?" description="The piece stays in the collection; only your note of it goes.">
          <div className="flex flex-wrap gap-4">
            <DialogClose asChild>
              <Button>Remove</Button>
            </DialogClose>
            <DialogClose asChild>
              <Button variant="text">Keep it</Button>
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="secondary">Open a side sheet</Button>
        </SheetTrigger>
        <SheetContent title="Filters" description="Sheets slide with the sheet token; under Calm they fade.">
          <p className="type-body text-ink">Sheet content sits on --paper with a 1 px --stone-strong edge.</p>
        </SheetContent>
      </Sheet>
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="secondary">Open a bottom sheet</Button>
        </SheetTrigger>
        <SheetContent side="bottom" title="Contents">
          <p className="type-body text-ink">Bottom sheets cap at 92svh and pad the safe area.</p>
        </SheetContent>
      </Sheet>
    </div>
  );
}

export function ToastSpecimens() {
  const toast = useToast();
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Button variant="secondary" onClick={() => toast.show({ message: "Saved to your list." })}>
        Show a toast (5 s)
      </Button>
      <Button
        variant="secondary"
        onClick={() => toast.show({ message: "Removed from your list.", action: { label: "Undo", onAction: () => toast.show({ message: "Restored to your list." }) } })}
      >
        Show a toast with an action (8 s)
      </Button>
    </div>
  );
}

export function ChipSpecimens() {
  const options = ["Brass and bronze", "Wood", "Textile", "Paper"];
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set(["Wood"]));
  return (
    <div role="group" aria-label="Material" className="flex flex-wrap gap-2">
      {options.map((o) => (
        <Chip
          key={o}
          selected={selected.has(o)}
          onClick={() =>
            setSelected((prev) => {
              const next = new Set(prev);
              if (next.has(o)) next.delete(o);
              else next.add(o);
              return next;
            })
          }
        >
          {o}
        </Chip>
      ))}
    </div>
  );
}

export function FormSpecimen() {
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [pending, setPending] = useState(false);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const next: Record<string, string[]> = {};
    const email = String(data.get("email") ?? "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next["email"] = ["Enter an email address in the form name@example.com."];
    if (!data.get("country")) next["country"] = ["Choose where the piece will be delivered."];
    if (!data.get("consent")) next["consent"] = ["Tick the box to continue."];
    setErrors(next);
    if (Object.keys(next).length === 0) {
      setPending(true);
      window.setTimeout(() => setPending(false), 1200);
    }
  }

  return (
    <form noValidate onSubmit={onSubmit} className="grid max-w-[30rem] gap-8">
      <Field label="Full name" hint="As it should appear on the certificate." optional>
        <Input name="name" autoComplete="name" />
      </Field>
      <Field label="Email" error={errors["email"]} required>
        <Input name="email" type="email" autoComplete="email" inputMode="email" />
      </Field>
      <Field label="Ship to" error={errors["country"]} required>
        <Select name="country" defaultValue="">
          <option value="" disabled>
            Choose a country
          </option>
          <option value="IN">India</option>
          <option value="GB">United Kingdom</option>
          <option value="US">United States</option>
        </Select>
      </Field>
      <Field label="A note for the house" optional>
        <Textarea name="note" rows={4} />
      </Field>
      <div>
        <Checkbox
          name="consent"
          label="I have read how the house keeps my details."
          hint="Required to continue."
          invalid={Boolean(errors["consent"])}
        />
        {errors["consent"] ? (
          <p className="field-error" role="alert">
            {errors["consent"][0]}
          </p>
        ) : null}
      </div>
      <div>
        <Button type="submit" pending={pending} pendingLabel="Sending…">
          Send the request
        </Button>
      </div>
    </form>
  );
}

const EASING_VAR: Record<string, string> = {
  out: "var(--ease-out)",
  in: "var(--ease-in)",
  "in-out": "var(--ease-in-out)",
  house: "var(--ease-house)",
  linear: "var(--ease-linear)",
};

/** Plays one opacity + 24 px move per token, at the token's duration under the current policy. */
export function MotionSpecimen() {
  const policy = useMotionPolicy();
  const [token, setToken] = useState<MotionTokenName>("ui");
  const [on, setOn] = useState(false);
  const spec = motion[token];
  const style = {
    opacity: on ? 1 : 0.15,
    transform: `translateX(calc(${on ? 24 : 0}px * var(--motion-scale)))`,
    transition: `opacity var(--dur-${token}) ${EASING_VAR[spec.ease] ?? "var(--ease-out)"}, transform var(--dur-${token}) ${EASING_VAR[spec.ease] ?? "var(--ease-out)"}`,
  } satisfies CSSProperties;

  return (
    <div className="grid gap-6">
      <p className="type-small text-text-muted" aria-live="polite">
        Current policy: <strong className="font-medium text-text">{policy}</strong>
        {policy === "reduced" ? " (every duration is a 120 ms fade; nothing travels)" : null}
      </p>
      <div className="flex flex-wrap items-end gap-4">
        <div className="min-w-[14rem]">
          <Field label="Token">
            <Select value={token} onChange={(e) => setToken(e.target.value as MotionTokenName)}>
              {Object.entries(motion).map(([name, t]) => (
                <option key={name} value={name}>
                  {name} · {t.ms}
                  {"maxMs" in t ? `–${t.maxMs}` : ""} ms
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Button variant="secondary" onClick={() => setOn((v) => !v)} aria-pressed={on}>
          {on ? "Return" : "Play"}
        </Button>
      </div>
      <div className="relative h-16 border-b border-line" aria-hidden="true">
        <span className="absolute bottom-3 left-0 block h-8 w-8 bg-accent" style={style} />
      </div>
      <p className="type-caption">{spec.use}</p>
    </div>
  );
}
