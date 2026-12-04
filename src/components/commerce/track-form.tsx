"use client";

import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { TextLink } from "@/components/system/text-link";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useSavedCommissions } from "./commission-store";
import { formatInr } from "./format";
import "./commerce.css";

export const DEMO_ORDER_REF = "AST-DEMO01";
const REF_FORMAT = /^AST-[A-Z0-9]{6}$/;

/** The life of a commission, from request to the door. Also shown beside the form on /track. */
export const STAGES = [
  { name: "Request received", note: "The house has your request and writes within one working day to confirm it." },
  { name: "With the maker", note: "Your maker has begun. Notes and photographs follow from the workshop." },
  { name: "Signed and certified", note: "The piece is checked, signed, numbered and issued its certificate of provenance." },
  { name: "Dispatched", note: "It leaves insured, with a tracking link from the courier." },
  { name: "Delivered", note: "Signed for at your door." },
] as const;

const DEMO = {
  placed: "2 November 2026",
  pieces: [{ title: "Dhokra Horse", qty: 1 }],
  totalMinor: 1_850_000,
  current: 2,
  dates: ["2 November 2026", "4 November 2026"],
};

const normalise = (s: string) => s.replace(/\s+/g, "").toUpperCase();
const longDate = (iso: string) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));

/** Reads ?ref= (the Commission Letter links here with it). Render inside <Suspense>. */
export function TrackFormFromQuery() {
  const ref = useSearchParams().get("ref") ?? "";
  return <TrackForm key={ref} initialRef={ref.slice(0, 20)} />;
}

export function TrackForm({ initialRef = "" }: { initialRef?: string }) {
  const saved = useSavedCommissions();
  const [ref, setRef] = useState(initialRef);
  const [shown, setShown] = useState<string | null>(initialRef ? normalise(initialRef) : null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setShown(normalise(ref));
  };
  const showDemo = () => {
    setRef(DEMO_ORDER_REF);
    setShown(DEMO_ORDER_REF);
  };

  const malformed = shown !== null && !REF_FORMAT.test(shown);
  const record = shown === DEMO_ORDER_REF ? null : saved.find((c) => c.ref === shown);

  return (
    <div className="grid gap-12">
      <form noValidate onSubmit={submit} className="grid gap-4">
        <div className="flex flex-wrap items-start gap-4">
          <Field
            id="track-ref"
            label="Commission reference"
            hint="Printed at the top of your Commission Letter, for example AST-7KQ2MD."
            error={malformed ? (shown ? "A reference is AST- followed by six letters or numbers." : "Enter the reference from your Commission Letter.") : undefined}
            className="min-w-0 flex-[1_1_16rem]"
          >
            <Input
              value={ref}
              onChange={(e) => setRef(e.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              className="tabular-nums tracking-wide"
            />
          </Field>
          <Button type="submit" variant="primary" className="cm-track-submit">
            Track
          </Button>
        </div>
        <p className="type-small m-0 text-text-muted">
          No reference yet?{" "}
          <button type="button" className="btn btn-text min-h-0 type-small" onClick={showDemo}>
            See a demonstration commission
          </button>
        </p>
      </form>

      <div aria-live="polite">
        {shown && !malformed ? (
          shown === DEMO_ORDER_REF ? (
            <Status
              refCode={shown}
              placed={DEMO.placed}
              pieces={DEMO.pieces}
              totalMinor={DEMO.totalMinor}
              current={DEMO.current}
              dates={DEMO.dates}
              demo
            />
          ) : record ? (
            <Status
              refCode={record.ref}
              placed={longDate(record.placedAt)}
              pieces={record.pieces}
              totalMinor={record.totalMinor}
              current={0}
              dates={[longDate(record.placedAt)]}
            />
          ) : (
            <section aria-labelledby="track-missing" className="grid gap-3 border-t border-line pt-8">
              <h2 id="track-missing" className="type-h3 m-0 text-ink">
                We cannot find <span className="tabular-nums" translate="no">{shown}</span>
              </h2>
              <p className="type-body m-0 max-w-[60ch] text-text-muted">
                In this preview, a commission can be followed only in the browser that placed it. Check the
                reference on your Commission Letter, or write to the house and we will tell you where your
                piece is.
              </p>
              <TextLink href="/contact" className="justify-self-start">
                Write to client care
              </TextLink>
            </section>
          )
        ) : null}
      </div>
    </div>
  );
}

function Status({ refCode, placed, pieces, totalMinor, current, dates, demo = false }: {
  refCode: string;
  placed: string;
  pieces: { title: string; qty: number }[];
  totalMinor: number;
  current: number;
  dates: string[];
  demo?: boolean;
}) {
  return (
    <section aria-labelledby="track-status" className="grid gap-8 border-t border-line pt-8">
      <div className="grid gap-2">
        <p className="type-label m-0 text-text-muted">{demo ? "Demonstration commission" : `Placed ${placed}`}</p>
        <h2 id="track-status" className="type-h3 m-0 text-ink">
          Commission <span className="tabular-nums" translate="no">{refCode}</span>
        </h2>
        <p className="type-body m-0 text-text-muted">
          {pieces.map((p) => (p.qty > 1 ? `${p.title} × ${p.qty}` : p.title)).join(", ")} ·{" "}
          <span className="tabular-nums">{formatInr(totalMinor)}</span>
        </p>
      </div>
      <ol className="cm-timeline">
        {STAGES.map((s, i) => {
          const state = i < current ? "done" : i === current ? "current" : "next";
          return (
            <li key={s.name} data-state={state} aria-current={i === current ? "step" : undefined}>
              <span className="cm-timeline__dot" aria-hidden="true" />
              <div>
                <p className="cm-timeline__name type-body m-0">
                  {s.name}
                  <span className="sr-only">{state === "done" ? ", complete" : state === "current" ? ", current stage" : ", to come"}</span>
                </p>
                {state !== "next" ? (
                  <p className="cm-timeline__note type-small text-text-muted">
                    {dates[i] ? `${dates[i]} · ` : ""}
                    {s.note}
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
