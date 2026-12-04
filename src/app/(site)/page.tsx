import type { Metadata } from "next";
import { homeCopy } from "@/messages/en/shell";

export const metadata: Metadata = { title: { absolute: `ASTITVA · ${homeCopy.metaTitle}` }, description: homeCopy.metaDescription };

/**
 * Foundation Home (§3.2 chapters 1–2 in House mode, type-led): the tagline, the Display H1, the
 * approved promise and the four promise words. CSS only (no Motion, no 3D). Replaced by the full Home.
 */
export default function HomePage() {
  return (
    <>
      <section aria-labelledby="home-title" className="container-content grid-house pt-24 pb-16 lg:pt-48 lg:pb-32">
        <div className="col-span-full text-center lg:col-start-2 lg:col-end-12">
          <p lang="hi" className="font-devanagari text-[1.375rem] text-wine lg:text-[1.75rem]">
            {homeCopy.tagline}
          </p>
          <h1 id="home-title" className="type-display mx-auto mt-6 max-w-[14ch] text-ink lg:mt-8">
            {homeCopy.heading}
          </h1>
        </div>
      </section>

      <section aria-labelledby="home-promise" className="container-content grid-house pb-24 lg:pb-48">
        <h2 id="home-promise" className="sr-only">
          {homeCopy.promiseLabel}
        </h2>
        <div className="col-span-full border-t border-teak pt-10 lg:col-start-3 lg:col-end-11 lg:pt-16">
          <p className="type-body-l mx-auto max-w-[44ch] text-center text-ink lg:text-[1.5rem] lg:leading-[1.5]">{homeCopy.promise}</p>
          <p className="type-small mt-6 text-center text-teak">
            <span translate="no">{homeCopy.transliteration}</span> · {homeCopy.meaning}
          </p>
        </div>
        <ul className="col-span-full mt-16 grid list-none grid-cols-2 border-t border-l border-stone-line p-0 lg:col-start-2 lg:col-end-12 lg:mt-24 lg:grid-cols-4">
          {homeCopy.cells.map((word, i) => (
            <li key={word} className="flex min-h-36 flex-col justify-between border-r border-b border-stone-line p-5 lg:min-h-48 lg:p-8">
              <span className="type-caption type-numerals">{String(i + 1).padStart(2, "0")}</span>
              <span className="type-h3 text-ink">{word}</span>
            </li>
          ))}
        </ul>
        <p className="type-small col-span-full mt-16 text-center text-teak lg:mt-24">{homeCopy.preparing}</p>
      </section>
    </>
  );
}
