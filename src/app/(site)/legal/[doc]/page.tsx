import type { Metadata } from "next";
import NextLink from "next/link";
import { notFound } from "next/navigation";
import { PageHeader, Section, TextLink } from "@/components/system";
import { formatLegalDate, legalDocs } from "../docs";
import "../legal.css";

type Props = { params: Promise<{ doc: string }> };

export function generateStaticParams() {
  return Object.keys(legalDocs).map((doc) => ({ doc }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { doc } = await params;
  const d = legalDocs[doc];
  return d
    ? { title: `${d.title} (draft)`, description: d.summary, robots: { index: false } }
    : { title: "Not found", robots: { index: false } };
}

/**
 * A legal document: PageHeader under Legal, then one Section with the contents (sticky on desktop)
 * beside the draft notice and the numbered text, set at the reading measure; other documents follow.
 */
export default async function LegalDocumentPage({ params }: Props) {
  const { doc } = await params;
  const d = legalDocs[doc];
  if (!d) notFound();
  const others = Object.entries(legalDocs).filter(([slug]) => slug !== doc);
  const revised = formatLegalDate(d.updated);

  return (
    <>
      <PageHeader
        breadcrumb={[{ label: "Legal", href: "/legal" }]}
        label={`Draft ${d.version} · Revised ${revised}`}
        title={d.title}
        standfirst={d.summary}
      />

      <Section aria-label={d.title}>
        <div className="legal-doc">
          <nav className="legal-toc" aria-labelledby="legal-toc-h">
            <p id="legal-toc-h" className="type-label legal-toc__label">
              Contents
            </p>
            <ol className="legal-toc__list">
              {d.sections.map((s, i) => (
                <li key={s.heading}>
                  <a href={`#s${i + 1}`} className="legal-toc__link">
                    <span aria-hidden="true" className="legal-toc__num">
                      {i + 1}
                    </span>
                    {s.heading}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <article className="legal-text">
            <div role="note" className="legal-draft">
              <p className="type-label legal-draft__label">Draft — pending counsel review</p>
              <p className="legal-draft__body">
                Version {d.version}, last revised <time dateTime={d.updated}>{revised}</time>. This text is a
                working draft and is not yet binding. The approved version will replace it here.
              </p>
            </div>

            {d.sections.map((s, i) => (
              <section
                key={s.heading}
                id={`s${i + 1}`}
                aria-labelledby={`s${i + 1}-h`}
                className="legal-clause"
              >
                <h2 id={`s${i + 1}-h`} className="legal-clause__heading type-h3">
                  <span className="legal-clause__num">{i + 1}.</span> {s.heading}
                </h2>
                {s.body.map((p) => (
                  <p key={p} className="legal-clause__p">
                    {p}
                  </p>
                ))}
              </section>
            ))}

            <footer className="legal-end">
              <p className="legal-end__text">
                Questions about this document? A person from the house will answer.
              </p>
              <TextLink href="/contact">Contact Us</TextLink>
            </footer>
          </article>
        </div>
      </Section>

      <Section tone="sandstone" aria-labelledby="legal-others-h">
        <h2 id="legal-others-h" className="type-h3 legal-others__title">
          Other documents
        </h2>
        <ul className="legal-others">
          {others.map(([slug, o]) => (
            <li key={slug}>
              <NextLink href={`/legal/${slug}`} prefetch={false} className="legal-others__link">
                <span className="type-card-title">{o.title}</span>
                <span className="legal-others__summary">{o.summary}</span>
                <span aria-hidden="true" className="legal-others__arrow">
                  →
                </span>
              </NextLink>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}
