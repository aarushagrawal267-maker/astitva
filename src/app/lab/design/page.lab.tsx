/**
 * /lab/design: the design specimen (§5, §5B.13–14, §6.14 "a specimen route"). Every token, type style
 * and component of the house, on daylight and lamp-light grounds. Never indexed; 404 in production.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Colophon, madeColophon, NativeName, Seal, SealGlyph, SignatureThread } from "@/components/heritage";
import {
  ArrowRightIcon,
  Badge,
  Button,
  Container,
  DemoBadge,
  DemoRibbon,
  InfoIcon,
  Link,
  Prose,
  Skeleton,
  ViewingPreferencesPanel,
} from "@/components/ui";
import { forbiddenPairs, levelFor, nonTextPairs, textPairs, tokenContrast, type DeclaredPair } from "@/styles/tokens/contrast";
import {
  breakpoints,
  containers,
  coreColors,
  easing,
  grid,
  motion,
  rhythm,
  semanticColors,
  spacingScale,
  supportingColors,
  typeScale,
  type TypeStyleName,
  type UiColor,
} from "@/styles/tokens";
import { ChipSpecimens, FormSpecimen, MotionSpecimen, OverlaySpecimens, ToastSpecimens } from "./specimen-client";

export const metadata: Metadata = {
  title: "Design specimen",
  robots: { index: false, follow: false, nocache: true },
};

/* ------------------------------------------------------------------ data */

const materials: Partial<Record<UiColor, { from: string; role: string }>> = {
  "ivory-lime": { from: "Lime-plaster walls of the alcove", role: "Daylight ground; text and primary fill in lamp-light" },
  sandstone: { from: "Lower walls, floor slabs, jaali stone", role: "Section bands; secondary text in lamp-light" },
  teak: { from: "The aged teak chowki", role: "Secondary text, captions; footer ground" },
  "brass-patina": { from: "Patinated brass, the diya", role: "1 px hairlines, progress line, icons 20 px and up. Never text" },
  wine: { from: "The logo wine", role: "Primary action, links, daylight focus; panels in lamp-light" },
  olive: { from: "The deck olive, deepened", role: "Verified Maker badge, tags" },
  marigold: { from: "The diya flame", role: "DEMO badge, lamp-light marker and focus. Never text on light grounds" },
  ink: { from: "Lamp-black ink", role: "Body text, primary icons" },
  paper: { from: "A step lighter than the wall", role: "Cards, inputs, popovers, plate mounts" },
  "sandstone-tint": { from: "Sandstone, thinned", role: "Skeletons, quiet panels, selection" },
  "stone-line": { from: "Mortar line", role: "Decorative dividers only" },
  "stone-strong": { from: "Stone in shade", role: "Input borders, control outlines (3:1)" },
  "wine-deep": { from: "The alcove's deep shadow", role: "The lamp-light ground" },
  error: { from: "Functional", role: "Form errors, daylight only, with an icon" },
  success: { from: "Functional", role: "Confirmations, daylight only" },
};

const typeSamples: Record<TypeStyleName, string> = {
  threshold: "The house by lamp-light",
  display: "Named work by named makers",
  h1: "The record of who made it",
  "piece-title": "A piece in lost-wax brass, from one mould",
  h2: "Where the price goes",
  h3: "In the maker’s words",
  "card-title": "A horse in brass, cast by the lost-wax method",
  h4: "Delivery address",
  "body-l": "Every piece carries its maker’s name at the weight of its own, and every claim on the page links in one tap to the record that proves it.",
  body: "Calm pages, fast in use: every interaction answers within a tenth of a second, and nothing waits on an animation. Text keeps a measure of about sixty-six characters.",
  small: "Demonstration render — not an ASTITVA piece. Colour corrected by the house.",
  label: "Dhokra · Bastar, Chhattisgarh",
  caption: "Photograph: [Photographer], at the workshop, [month year].",
};

/* ------------------------------------------------------------ primitives */

function Section({ id, index, title, intro, children }: { id: string; index: string; title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-8 border-t border-line pt-12 pb-rhythm-2">
      <div className="grid-house gap-y-10">
        <header className="col-span-full lg:col-span-3">
          <p className="type-label type-numerals mb-3">{index}</p>
          <h2 id={`${id}-title`} className="type-h2">
            {title}
          </h2>
          {intro ? <p className="type-small mt-4 max-w-[34ch] text-text-muted">{intro}</p> : null}
        </header>
        <div className="col-span-full grid gap-16 lg:col-span-9">{children}</div>
      </div>
    </section>
  );
}

function Sub({ title, children, note }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-line pb-3">
        <h3 className="type-h4">{title}</h3>
        {note ? <p className="type-caption">{note}</p> : null}
      </div>
      {children}
    </div>
  );
}

function Swatch({ name, hex }: { name: UiColor; hex: string }) {
  const m = materials[name];
  return (
    <figure className="grid min-w-0 grid-cols-1 content-start gap-3">
      <div className="aspect-[4/3] border border-stone-line" style={{ backgroundColor: `var(--${name})` }} />
      <figcaption className="grid gap-1 [overflow-wrap:anywhere]">
        <code className="type-small type-numerals font-medium [overflow-wrap:anywhere]">--{name}</code>
        <span className="type-caption type-numerals">{hex}</span>
        <span className="type-caption">{m?.from ?? "House theme colour"}</span>
        <span className="type-small text-text">{m?.role ?? "Burgundy theme (10 Dec 2026)"}</span>
      </figcaption>
    </figure>
  );
}

function TokenChip({ name }: { name: UiColor }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden="true" className="inline-block size-4 border border-stone-strong" style={{ backgroundColor: `var(--${name})` }} />
      <code className="type-small type-numerals">--{name}</code>
    </span>
  );
}

const th = "type-label py-3 pe-6 text-start align-bottom font-medium";
const td = "py-3 pe-6 align-top";

function PairTable({ caption, pairs, kind }: { caption: string; pairs: readonly (Omit<DeclaredPair, "min"> & { min?: number; max?: number })[]; kind: "text" | "ui" | "fail" }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[40rem] border-collapse">
        <caption className="type-small mb-4 text-start text-text-muted">{caption}</caption>
        <thead className="border-b border-line">
          <tr>
            <th scope="col" className={th}>
              Sample
            </th>
            <th scope="col" className={th}>
              Foreground on ground
            </th>
            <th scope="col" className={`${th} text-end`}>
              Computed
            </th>
            <th scope="col" className={`${th} text-end`}>
              §5.2
            </th>
            <th scope="col" className={th}>
              Result
            </th>
            <th scope="col" className={th}>
              Use
            </th>
          </tr>
        </thead>
        <tbody>
          {pairs.map((p) => {
            const ratio = tokenContrast(p.fg, p.bg);
            const verdict = kind === "fail" ? "Fails, as declared" : kind === "ui" ? (ratio >= 3 ? "Passes 3:1" : "Fails") : levelFor(ratio);
            return (
              <tr key={`${p.fg}-${p.bg}`} className="border-b border-line">
                <td className={td}>
                  <span
                    className="inline-flex h-10 w-16 items-center justify-center border border-stone-line font-serif text-[1.25rem]"
                    style={{ backgroundColor: `var(--${p.bg})`, color: `var(--${p.fg})` }}
                    aria-hidden="true"
                  >
                    {kind === "ui" ? <span className="block h-0.5 w-8" style={{ backgroundColor: `var(--${p.fg})` }} /> : "Aa"}
                  </span>
                </td>
                <td className={`${td} type-small`}>
                  <code className="type-numerals">--{p.fg}</code> on <code className="type-numerals">--{p.bg}</code>
                </td>
                <td className={`${td} type-small type-numerals text-end`}>{ratio.toFixed(2)}</td>
                <td className={`${td} type-small type-numerals text-end text-text-muted`}>{p.specRatio.toFixed(2)}</td>
                <td className={`${td} type-small`}>{verdict}</td>
                <td className={`${td} type-small text-text-muted`}>{p.use}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ page */

const sections = [
  ["colour", "Colour"],
  ["contrast", "Contrast"],
  ["type", "Type"],
  ["space", "Space and grid"],
  ["motion", "Motion"],
  ["components", "Components"],
  ["heritage", "Heritage marks"],
  ["lamp", "Lamp-light"],
  ["preferences", "Viewing preferences"],
] as const;

export default function DesignSpecimenPage() {
  if (process.env["APP_ENV"] === "production") notFound();

  return (
    <main id="main" className="[&_code]:font-sans">
      <Container width="content" className="pt-rhythm-2 pb-rhythm-1">
        <header className="grid-house gap-y-10">
          <div className="col-span-full lg:col-span-8">
            <p className="type-label mb-6">ASTITVA · Laboratory, not indexed</p>
            <h1 className="type-display">Design specimen</h1>
            <p className="type-body-l mt-8 max-w-[52ch] text-text-muted">
              Every token, type style and component of the house, set on daylight and on lamp-light. One source, in{" "}
              <code className="type-numerals">src/styles/tokens</code>, feeds this page, the CSS and the 3D layer.
            </p>
          </div>
          <nav aria-label="Specimen sections" className="col-span-full lg:col-span-4 lg:pt-16">
            <ol className="grid gap-0">
              {sections.map(([id, label], i) => (
                <li key={id} className="flex items-baseline gap-4 border-b border-line">
                  <span className="type-caption type-numerals w-6">{String(i + 1).padStart(2, "0")}</span>
                  <Link href={`#${id}`} variant="nav">
                    {label}
                  </Link>
                </li>
              ))}
            </ol>
          </nav>
        </header>
      </Container>

      <div aria-hidden="true" className="h-rhythm-3" />

      <Container width="content">
        {/* 01 Colour */}
        <Section id="colour" index="01" title="Colour" intro="Materials of the alcove, in daylight. Components use the semantic layer, never a material directly.">
          <Sub title="Core tokens" note="§5.2 contract names">
            <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-4">
              {Object.entries(coreColors).map(([name, hex]) => (
                <Swatch key={name} name={name as UiColor} hex={hex} />
              ))}
            </div>
          </Sub>
          <Sub title="Supporting tints and shades" note="--shadow-teak is a 3D-only token and never appears here">
            <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-4">
              {Object.entries(supportingColors).map(([name, hex]) => (
                <Swatch key={name} name={name as UiColor} hex={hex} />
              ))}
            </div>
          </Sub>
          <Sub title="Semantic layer" note='Remapped by [data-light="lamp"]'>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[36rem] border-collapse">
                <thead className="border-b border-line">
                  <tr>
                    <th scope="col" className={th}>
                      Alias
                    </th>
                    <th scope="col" className={th}>
                      Daylight
                    </th>
                    <th scope="col" className={th}>
                      Lamp-light
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(semanticColors).map(([alias, map]) => (
                    <tr key={alias} className="border-b border-line">
                      <td className={`${td} type-small`}>
                        <code className="type-numerals">--{alias}</code>
                      </td>
                      <td className={td}>
                        <TokenChip name={map.daylight} />
                      </td>
                      <td className={td}>
                        <TokenChip name={map.lamp} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Sub>
        </Section>

        {/* 02 Contrast */}
        <Section
          id="contrast"
          index="02"
          title="Contrast"
          intro="Computed here from the HEX values with WCAG 2.x relative luminance, and re-verified by the token test."
        >
          <PairTable caption="Recommended text pairings: AA 4.5:1 for normal text, AAA 7:1." pairs={textPairs} kind="text" />
          <PairTable caption="Non-text pairings: component boundaries, icons, focus indicators; 3:1." pairs={nonTextPairs} kind="ui" />
          <PairTable caption="Pairings that fail and must not be used for text." pairs={forbiddenPairs} kind="fail" />
        </Section>

        {/* 03 Type */}
        <Section id="type" index="03" title="Type" intro="Newsreader for the house serif; Anek Latin and Anek Devanagari for the sans; Tiro Devanagari Hindi as the native hand. Fluid sizes in rem, never below 13 px.">
          <Sub title="Scale" note="Mobile → desktop, px">
            <div className="grid">
              {(Object.keys(typeScale) as TypeStyleName[]).map((name) => {
                const s = typeScale[name];
                return (
                  <div key={name} className="grid gap-4 border-b border-line py-8 sm:grid-cols-[12rem_1fr] sm:gap-8">
                    <dl className="type-caption grid content-start gap-1">
                      <dt className="type-small font-medium text-text">
                        <code>type-{name}</code>
                      </dt>
                      <dd className="type-numerals">
                        {s.family === "serif" ? "Serif" : "Sans"} · {s.min}
                        {s.max !== s.min ? ` → ${s.max}` : ""} px
                      </dd>
                      <dd className="type-numerals">
                        Line {s.lineHeight} · Tracking {s.tracking}em · {s.weight}
                      </dd>
                    </dl>
                    <p className={`type-${name}`}>{typeSamples[name]}</p>
                  </div>
                );
              })}
            </div>
          </Sub>
          <Sub title="Numerals" note="Tabular lining figures; specimen values only">
            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              {[
                ["Price, en-IN grouping", "₹1,25,000"],
                ["Edition", "No. 07 of 25"],
                ["Creation serial", "AST-[CRAFT]-2026-00007"],
                ["Public code", "XXXX-XXXX-XXXX-X"],
              ].map(([label, value]) => (
                <div key={label} className="grid gap-1 border-b border-line pb-4">
                  <dt className="type-label">{label}</dt>
                  <dd className="type-h3 type-numerals font-serif">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="type-body">
              IAST and marks: <span translate="no">ā ṛ ṣ ś ṇ</span> · Nº · ₹ ·{" "}
              <span className="type-numerals">0123456789</span>
            </p>
          </Sub>
          <Sub title="Native script" note="lang and attribution required; line box reserved at 1.7 for Devanagari">
            <div className="grid gap-6 sm:grid-cols-2">
              <NativeName
                as="p"
                className="type-h2"
                text="अस्तित्व"
                lang="hi"
                attribution="Hindi: the house name, meaning existence"
                reviewed
                latin="Astitva"
                layout="stacked"
                showAttribution
              />
              <p className="type-small text-text-muted">
                Native-script strings render only after a native reader has reviewed them; until then the Latin form stands alone.
                Indic scripts are never tracked, uppercased, italicised or synthesised.
              </p>
            </div>
          </Sub>
        </Section>

        {/* 04 Space and grid */}
        <Section id="space" index="04" title="Space and grid" intro="A 4 px base and a short, fixed scale. 4, 8 and 12 columns; one 192 px silence per page.">
          <Sub title="Spacing scale" note="px">
            <ol className="grid gap-3">
              {spacingScale.map((n) => (
                <li key={n} className="grid grid-cols-[3rem_1fr] items-center gap-4">
                  <span className="type-caption type-numerals text-end">{n}</span>
                  <span aria-hidden="true" className="block h-3 bg-sandstone" style={{ inlineSize: `${n}px` }} />
                </li>
              ))}
            </ol>
          </Sub>
          <Sub title="Section rhythm" note="Mobile / desktop">
            <dl className="grid gap-3 sm:grid-cols-3">
              {Object.entries(rhythm).map(([k, v]) => (
                <div key={k} className="border-b border-line pb-3">
                  <dt className="type-small font-medium">
                    <code>rhythm-{k}</code>
                  </dt>
                  <dd className="type-caption type-numerals">
                    {v.mobile} / {v.desktop} px
                  </dd>
                </div>
              ))}
            </dl>
          </Sub>
          <Sub title="House grid" note="Resize the window: 4 / 8 / 12 columns">
            <div className="grid-house" aria-hidden="true">
              {Array.from({ length: 12 }, (_, i) => (
                <div
                  key={i}
                  className="h-24 bg-sandstone-tint [&:nth-child(n+5)]:hidden sm:[&:nth-child(n+5)]:block sm:[&:nth-child(n+9)]:hidden lg:[&:nth-child(n+9)]:block"
                />
              ))}
            </div>
            <dl className="type-caption type-numerals grid gap-2 sm:grid-cols-4">
              <div>
                <dt className="font-medium text-text">Below {breakpoints.sm}</dt>
                <dd>
                  {grid.base.columns} cols · gutter {grid.base.gutter} · margin {grid.base.margin}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-text">
                  {breakpoints.sm}–{breakpoints.lg - 1}
                </dt>
                <dd>
                  {grid.sm.columns} cols · gutter {grid.sm.gutter} · margin {grid.sm.margin}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-text">{breakpoints.lg} and up</dt>
                <dd>
                  {grid.lg.columns} cols · gutter {grid.lg.gutter} · margin {grid.lg.margin}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-text">{breakpoints["2xl"]} and up</dt>
                <dd>margin {grid["2xl"].margin}</dd>
              </div>
            </dl>
          </Sub>
          <Sub title="Widths">
            <dl className="type-small grid gap-2">
              <div className="flex gap-4">
                <dt className="w-24 font-medium">Text</dt>
                <dd className="type-numerals">{containers.text}, columns 3–9 or 4–9</dd>
              </div>
              <div className="flex gap-4">
                <dt className="w-24 font-medium">Content</dt>
                <dd className="type-numerals">{containers.content} px</dd>
              </div>
              <div className="flex gap-4">
                <dt className="w-24 font-medium">Wide</dt>
                <dd className="type-numerals">{containers.wide} px (the Atlas)</dd>
              </div>
            </dl>
          </Sub>
        </Section>

        {/* 05 Motion */}
        <Section id="motion" index="05" title="Motion" intro="Light moves, objects rest. Only opacity and transform animate; under Calm every duration becomes a 120 ms fade.">
          <Sub title="Tokens" note="§5.9 = §5B.14">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[36rem] border-collapse">
                <thead className="border-b border-line">
                  <tr>
                    <th scope="col" className={th}>
                      Token
                    </th>
                    <th scope="col" className={`${th} text-end`}>
                      ms
                    </th>
                    <th scope="col" className={th}>
                      Easing
                    </th>
                    <th scope="col" className={th}>
                      Use
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(motion).map(([name, t]) => (
                    <tr key={name} className="border-b border-line">
                      <td className={`${td} type-small`}>
                        <code>{name}</code>
                      </td>
                      <td className={`${td} type-small type-numerals text-end`}>
                        {t.ms}
                        {"maxMs" in t ? `–${t.maxMs}` : ""}
                      </td>
                      <td className={`${td} type-caption type-numerals`}>
                        {t.ease} ({easing[t.ease].join(", ")})
                      </td>
                      <td className={`${td} type-small text-text-muted`}>{t.use}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Sub>
          <Sub title="Try a token">
            <MotionSpecimen />
          </Sub>
        </Section>

        {/* 06 Components */}
        <Section id="components" index="06" title="Components" intro="Thin, quiet and typographic. One primary action per view; every target at least 44 px.">
          <Sub title="Buttons" note="Square corners, 48 px; 56 px in checkout">
            <div className="flex flex-wrap items-center gap-4">
              <Button>Commission this piece</Button>
              <Button variant="secondary">View in 3D</Button>
              <Button variant="text">Read the record</Button>
              <Button disabled>Unavailable</Button>
              <Button pending pendingLabel="Saving…">
                Save
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <Button size="tall">Pay securely</Button>
              <Button variant="secondary">
                Next <ArrowRightIcon />
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-4 bg-wine-deep p-8" data-ground="photo">
              <Button variant="quiet">Enter the Viewing Room</Button>
              <p className="type-caption text-sandstone">Quiet primary: over media only (stand-in ground).</p>
            </div>
          </Sub>

          <Sub title="Links" note="Body links are always underlined; standalone and nav links draw the graver line">
            <p className="type-body measure">
              The price build-up is published for every piece, and the{" "}
              <Link href="#contrast">verification record</Link> sits one tap from each claim.
            </p>
            <div className="flex flex-wrap items-center gap-8">
              <Link href="#type" variant="standalone">
                Meet the makers
              </Link>
              <Link href="#motion" variant="nav">
                Collections
              </Link>
              <Link href="#components" variant="nav" aria-current="page">
                Current page
              </Link>
            </div>
          </Sub>

          <Sub title="Badges and chips" note="Words, never colour alone; 13 px minimum">
            <div className="flex flex-wrap items-center gap-3">
              <Badge tone="verified">Verified Maker</Badge>
              <Badge>Made in 6–9 weeks</Badge>
              <Badge tone="edition">Edition of 25</Badge>
              <Badge>One of a Kind</Badge>
              <DemoBadge />
              <DemoBadge label="Demonstration" />
            </div>
            <p className="type-body">
              by [Maker] <SealGlyph />
            </p>
            <ChipSpecimens />
          </Sub>

          <Sub title="Form" note="Labels above, errors below with an icon, announced politely; daylight only">
            <div className="bg-surface-raised p-8 sm:p-12">
              <FormSpecimen />
            </div>
          </Sub>

          <Sub title="Dialog, sheet and toast">
            <OverlaySpecimens />
            <ToastSpecimens />
          </Sub>

          <Sub title="Honesty strips" note="§4.10">
            <DemoRibbon />
            <div className="relative aspect-[4/5] max-w-[16rem] bg-sandstone-tint">
              <DemoBadge placement="overlay" />
              <p className="type-small absolute inset-x-4 bottom-4 text-teak">Demonstration render — not an ASTITVA piece</p>
            </div>
          </Sub>

          <Sub title="Skeleton" note="Flat --sandstone-tint at final geometry, after 300 ms; no shimmer">
            <div className="grid max-w-[30rem] grid-cols-[6rem_1fr] gap-4" aria-busy="true" aria-label="Loading example">
              <Skeleton className="aspect-[4/5] w-full" />
              <div className="grid content-start gap-3">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-1/3" />
              </div>
            </div>
          </Sub>

          <Sub title="Fallback note">
            <p className="type-small flex items-center gap-2 text-text-muted">
              <InfoIcon className="size-5 shrink-0" /> Showing the 360° view on this device.
            </p>
          </Sub>

          <Sub title="Prose" note="Editorial measure, 66ch">
            <Prose>
              <p>
                The house works with a small number of verified makers. Each piece is made to order or exists once, and every claim made
                about it — who made it, where, of what, and what they were paid — links to a record.
              </p>
              <h3>What the record holds</h3>
              <ul>
                <li>The maker’s name, as they write it.</li>
                <li>The district and state of the workshop.</li>
                <li>The days at the bench and the materials used.</li>
              </ul>
              <blockquote>A quotation from a maker is set at the same size as its translation, original first.</blockquote>
              <p>
                Read <a href="#heritage">how the certificate is signed</a>.
              </p>
            </Prose>
          </Sub>
        </Section>

        {/* 07 Heritage */}
        <Section id="heritage" index="07" title="Heritage marks" intro="Every mark has an owner. One ceremonial element per section; the certificate is the exception.">
          <Sub title="Signature thread" note="Placeholder line drawn by the house until the scanned block print arrives (§5.6)">
            <div className="grid gap-3 bg-ivory-lime py-6">
              <SignatureThread />
              <p className="type-caption">--wine on --ivory-lime: a closing divider in content.</p>
            </div>
            <div data-ground="teak" className="grid gap-3 pb-6">
              <SignatureThread tone="sandstone" />
              <p className="type-caption px-6 text-sandstone">--sandstone on --teak: the top edge of the footer.</p>
            </div>
          </Sub>
          <Sub title="Seal" note="A single ink line; static; only where the house attests">
            <div className="flex flex-wrap items-end gap-12">
              {[112, 96, 72].map((size) => (
                <figure key={size} className="grid justify-items-center gap-3">
                  <Seal size={size} label={null} />
                  <figcaption className="type-caption type-numerals">{size} px</figcaption>
                </figure>
              ))}
              <figure className="grid justify-items-center gap-3">
                <Seal size={96} tone="wine" label={null} />
                <figcaption className="type-caption">--wine</figcaption>
              </figure>
            </div>
          </Sub>
          <Sub title="Colophon" note="Typographic, not a motif; values here are placeholders">
            <Colophon seal>
              {madeColophon({
                maker: "[Maker]",
                district: "[District]",
                state: "[State]",
                material: "[material]",
                days: 40,
                completed: "[date]",
                number: 7,
                of: 25,
              })}
            </Colophon>
          </Sub>
        </Section>
      </Container>

      {/* 08 Lamp-light: a full-bleed band with a hard edge */}
      <div data-light="lamp" className="mt-rhythm-1">
        <Container width="content" className="py-rhythm-2">
          <section id="lamp" aria-labelledby="lamp-title" className="grid-house gap-y-12">
            <header className="col-span-full lg:col-span-3">
              <p className="type-label type-numerals mb-3">08</p>
              <h2 id="lamp-title" className="type-h2">
                Lamp-light
              </h2>
              <p className="type-small mt-4 max-w-[34ch] text-text-muted">
                The same house by lamp-light: the room, its threshold band and one film band per page. Never forms.
              </p>
            </header>
            <div className="col-span-full grid gap-16 lg:col-span-9">
              <div className="grid gap-6">
                <p className="type-display">The inner room</p>
                <p className="type-body-l measure">
                  Text sits in --ivory-lime on --wine-deep; secondary text in --sandstone. Line height opens by 0.04 and small text gains
                  0.01em of tracking.
                </p>
                <p className="type-small measure text-text-muted">Secondary text, as in a caption or a maker line.</p>
              </div>

              <div className="grid gap-6 border-t border-accent-line pt-8">
                <div className="flex flex-wrap items-center gap-4">
                  <Button>View the piece</Button>
                  <Button variant="secondary">Details</Button>
                  <Button variant="quiet">Previous</Button>
                  <Link href="#lamp" variant="standalone">
                    Leave the room
                  </Link>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Badge tone="lamp">Verified Maker</Badge>
                  <Badge tone="lamp">Edition of 25</Badge>
                  <DemoBadge />
                </div>
                <ol className="type-numerals flex gap-6 text-[0.9375rem]" aria-label="Stops">
                  {["01", "02", "03", "04"].map((n, i) => (
                    <li key={n}>
                      <a
                        href="#lamp"
                        aria-current={i === 1 ? "step" : undefined}
                        className="inline-flex min-h-11 min-w-11 items-center justify-center text-text no-underline aria-[current=step]:text-marker aria-[current=step]:underline aria-[current=step]:decoration-2 aria-[current=step]:underline-offset-8"
                      >
                        {n}
                      </a>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="grid gap-6 sm:grid-cols-2">
                <aside className="grid gap-3 border-t border-accent-line bg-surface-raised p-8" aria-label="Information panel example">
                  <p className="type-h3">A raised panel on --wine</p>
                  <p className="type-small text-text-muted">The Viewing Room information panel: --ivory-lime text, --sandstone secondary.</p>
                  <p className="type-small">
                    by [Maker] <SealGlyph />
                  </p>
                </aside>
                <div className="grid content-center justify-items-center gap-3">
                  <Seal size={96} tone="ivory" label={null} />
                  <p className="type-caption">The seal in --ivory-lime</p>
                </div>
              </div>
            </div>
          </section>
        </Container>
      </div>

      <Container width="content" className="pt-rhythm-2 pb-rhythm-3">
        {/* 09 Viewing preferences */}
        <Section
          id="preferences"
          index="09"
          title="Viewing preferences"
          intro="Stored on this device and applied before first paint by the head script. Calm behaves exactly like the reduced-motion setting."
        >
          <div className="max-w-[32rem] bg-surface-raised p-8">
            <ViewingPreferencesPanel />
          </div>
        </Section>
      </Container>
    </main>
  );
}
