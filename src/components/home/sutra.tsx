import type { ReactNode } from "react";
import { DemoBadge } from "@/components/ui/demo-badge";
import { Link } from "@/components/ui/link";
import { Seal } from "@/components/heritage/seal";
import { demoCertificateCodes } from "@/content";
import type { SutraRecord } from "./home-data";
import { VerifyField } from "./verify-field";

import { DemoImage } from "@/components/ui/demo-image";
/**
 * Chapter 3, the Sutra (§5B.4): one flat 1 px brass line from the maker's mark, through five ticks
 * (Maker, Craft, Region, Story, Piece), ending under the serial of one finished Creation.
 * Server-rendered and complete without JavaScript; HomeMotion marks the current tick.
 * In House mode it follows the house's sample record and says so. No price in this chapter.
 */
const STEPS = [
  { key: "maker", n: "01", name: "Maker" },
  { key: "craft", n: "02", name: "Craft" },
  { key: "region", n: "03", name: "Region" },
  { key: "story", n: "04", name: "Story" },
  { key: "piece", n: "05", name: "Piece" },
] as const;

type StepKey = (typeof STEPS)[number]["key"];

function Photo({ src, alt, ratio }: { src: string | null | undefined; alt: string; ratio: string }) {
  return (
    <div className="sutra-photo" style={{ aspectRatio: ratio }}>
      {src ? (
        <DemoImage src={src} alt={alt} loading="lazy" decoding="async" />
      ) : (
        <p className="sutra-photo-absent type-small">Photograph to be commissioned with the maker&rsquo;s consent.</p>
      )}
      <DemoBadge placement="overlay" />
    </div>
  );
}

/** Diagrammatic Atlas crop (§5.2.1 palette): land in sandstone tint, the district lit in paper. */
function AtlasCrop({ district, state }: { district: string; state: string }) {
  return (
    <figure className="sutra-atlas">
      <svg viewBox="0 0 320 180" role="img" aria-label={`Diagram: ${district} district within ${state}. Not to scale.`}>
        <rect width="320" height="180" className="atlas-water" />
        <path
          className="atlas-land"
          d="M18 30 C70 12 120 22 170 16 C220 10 268 26 300 48 C312 82 300 120 286 150 C240 170 180 166 132 170 C86 172 46 160 24 132 C10 104 8 62 18 30 Z"
        />
        <path
          className="atlas-district"
          d="M128 70 C146 58 170 60 186 70 C200 82 198 104 184 116 C166 128 140 126 126 112 C114 100 114 80 128 70 Z"
        />
        <circle cx="157" cy="92" r="14" className="atlas-ring" />
        <circle cx="157" cy="92" r="2.5" className="atlas-stop" />
        <text x="196" y="88" className="atlas-label-district">
          {district}
        </text>
        <text x="196" y="102" className="atlas-label">
          District
        </text>
        <text x="36" y="56" className="atlas-label">
          {state}
        </text>
        <path d="M296 22 L296 38 M292 26 L296 22 L300 26" className="atlas-tick" />
        <text x="296" y="50" textAnchor="middle" className="atlas-label">
          N
        </text>
      </svg>
      <figcaption className="type-caption">
        {district}, {state} · diagram, not to scale
      </figcaption>
    </figure>
  );
}

function Step({
  step,
  figure,
  children,
}: {
  step: (typeof STEPS)[number];
  figure: ReactNode;
  children: ReactNode;
}) {
  return (
    <article id={`sutra-${step.key}`} className="sutra-step" data-sutra-step={step.key} data-home-reveal="" aria-labelledby={`sutra-${step.key}-h`}>
      <div className="sutra-figure" data-step={step.key}>
        {figure}
      </div>
      <div className="sutra-text" data-sutra-sticky="">
        <p className="sutra-step-n type-label">
          <span className="type-numerals">{step.n}</span> {step.name}
        </p>
        {children}
      </div>
    </article>
  );
}

export function Sutra({ record, mode }: { record: SutraRecord; mode: "house" | "biography" }) {
  const { piece, craft, maker, serial } = record;
  const district = maker?.district ?? craft.region;
  const state = maker?.state ?? craft.state;
  const processFact = craft.process[0] ?? craft.summary;
  const has3d = piece.model !== null;

  const body: Record<StepKey, { figure: ReactNode; text: ReactNode }> = {
    maker: {
      figure: <Photo src={maker?.image ?? craft.image} alt={`A workshop of ${craft.name}, ${district}. Demonstration photograph; no maker is shown.`} ratio="4 / 5" />,
      text: (
        <>
          <h3 id="sutra-maker-h" className="type-h3">
            {maker?.label ?? `Demonstration maker · ${craft.name}, ${district}`}
          </h3>
          <p className="type-body">
            {maker?.statement ?? "[Maker]’s words, in their own voice, appear here once they have consented to be named."}
          </p>
          <p className="type-small sutra-note">
            In house mode the maker is shown by role and place. A named master and their mark appear only with
            their recorded consent.
          </p>
          {maker ? (
            <Link href={`/artisans/${maker.slug}`} variant="standalone">
              Meet the maker
            </Link>
          ) : null}
        </>
      ),
    },
    craft: {
      figure: <Photo src={piece.images.details[0] ?? craft.image} alt={`Tool on material: ${craft.name}. Demonstration photograph.`} ratio="3 / 2" />,
      text: (
        <>
          <h3 id="sutra-craft-h" className="type-h3">
            {craft.name}
          </h3>
          <p className="type-body">{craft.summary}</p>
          <dl className="sutra-dl">
            <div>
              <dt>Technique</dt>
              <dd>{craft.process.slice(0, 3).join(", ") || craft.family}</dd>
            </div>
            <div>
              <dt>Material</dt>
              <dd>{(piece.materials.length ? piece.materials : craft.materials).join(", ")}</dd>
            </div>
            <div>
              <dt>Time</dt>
              <dd className="type-numerals">
                {piece.leadWeeks[0]}–{piece.leadWeeks[1]} weeks
              </dd>
            </div>
          </dl>
          <Link href={`/crafts/${craft.slug}`} variant="standalone">
            The craft of {craft.name}
          </Link>
        </>
      ),
    },
    region: {
      figure: <AtlasCrop district={district} state={state} />,
      text: (
        <>
          <h3 id="sutra-region-h" className="type-h3">
            {district}, {state}
          </h3>
          <p className="type-body">
            Where the material is gathered and the work is done. {craft.giStatus ? `${craft.giStatus}.` : ""}
          </p>
          <p className="type-small sutra-note">We name the district, never the village.</p>
        </>
      ),
    },
    story: {
      figure: (
        <blockquote className="sutra-quote">
          <p className="type-h2">{processFact}</p>
          <footer className="type-small">A process fact, recorded by the house. No consented quote is on record for this sample.</footer>
        </blockquote>
      ),
      text: (
        <>
          <h3 id="sutra-story-h" className="type-h3">
            How it is made
          </h3>
          <ol className="sutra-process">
            {craft.process.slice(0, 5).map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ol>
        </>
      ),
    },
    piece: {
      figure: <Photo src={piece.images.hero} alt={`${piece.title}, finished, on the house’s carved teak bajot. Demonstration photograph.`} ratio="4 / 5" />,
      text: (
        <>
          <h3 id="sutra-piece-h" className="type-h3">
            {piece.title}
          </h3>
          <p className="sutra-serial">
            <span className="type-numerals">No. {serial}</span>
            <span className="sutra-serial-line" aria-hidden="true" />
          </p>
          <p className="type-body">Yours will carry its own.</p>
          <div className="sutra-actions">
            <Link href={`/piece/${piece.slug}`} variant="plain" className="btn btn-primary">
              Commission this piece
            </Link>
            {has3d ? (
              <Link href={`/piece/${piece.slug}?view=3d`} variant="standalone">
                View in 3D
              </Link>
            ) : null}
          </div>
        </>
      ),
    },
  };

  return (
    <section className="home-sutra" aria-labelledby="sutra-h" data-sutra="" data-current="1" data-chapter="sutra">
      <header className="sutra-opening container-content">
        <p className="type-label sutra-overline">
          The provenance of one piece{mode === "house" ? " · the house’s sample record" : ""}
        </p>
        <h2 id="sutra-h" className="type-h1">
          One piece, from the hand that made it.
        </h2>
        <p className="type-body-l">
          {piece.title} · <span className="type-numerals">No. {serial}</span> · {record.editionLabel}{" "}
          <DemoBadge label="Demonstration" />
        </p>
        <nav className="sutra-jumps" aria-label="Steps of the provenance line">
          <a href="#sutra-piece" className="link-standalone">
            Skip to the piece
          </a>
          <ol>
            {STEPS.map((s) => (
              <li key={s.key}>
                <a href={`#sutra-${s.key}`} className="sutra-jump">
                  <span className="type-numerals">{s.n}</span> {s.name}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </header>

      <div className="sutra-body container-content">
        <nav className="sutra-rail" aria-label="Provenance line">
          <span className="sutra-mark" aria-hidden="true">
            अ
          </span>
          <span className="sutra-line" aria-hidden="true">
            <span className="sutra-line-drawn" />
          </span>
          <ol>
            {STEPS.map((s, i) => (
              <li key={s.key}>
                <a
                  href={`#sutra-${s.key}`}
                  data-sutra-tick={s.key}
                  data-tick={i === 0 ? "current" : "future"}
                  {...(i === 0 ? { "aria-current": "step" as const } : {})}
                >
                  <span className="sutra-tick" aria-hidden="true" />
                  <span className="sutra-tick-label">
                    {s.name}
                    <span className="sutra-now"> · Now</span>
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="sutra-steps">
          {STEPS.map((s) => (
            <Step key={s.key} step={s} figure={body[s.key].figure}>
              {body[s.key].text}
            </Step>
          ))}
        </div>
      </div>

      <div className="sutra-closing container-content">
        <div className="sutra-certificate" aria-label="Certificate of the sample record" role="group">
          <Seal size={72} tone="wine" label={null} />
          <div>
            <p className="type-label">Certificate · sample record</p>
            <p className="type-card-title">{piece.title}</p>
            <p className="type-small type-numerals">No. {serial}</p>
            <p className="type-small">
              {craft.name} · {district}, {state}
            </p>
          </div>
          <span className="sutra-certificate-line" aria-hidden="true" />
          <DemoBadge placement="overlay" />
        </div>
        <div className="sutra-closing-copy">
          <p className="type-h3">Every ASTITVA certificate carries this line.</p>
          <VerifyField label="Verify a certificate code" />
          {demoCertificateCodes[0] ? (
            <p className="type-small sutra-note">
              To try it, use the demonstration code <span className="type-numerals">{demoCertificateCodes[0]}</span>.
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
