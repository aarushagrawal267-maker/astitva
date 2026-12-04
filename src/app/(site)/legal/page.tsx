import type { Metadata } from "next";
import NextLink from "next/link";
import { PageHeader, Section, SectionHeading, Split, TextLink } from "@/components/system";
import { formatLegalDate, legalDocs } from "./docs";
import "./legal.css";

export const metadata: Metadata = {
  title: "Legal",
  description: "Terms of sale, privacy, returns and cancellations, and cookies.",
  alternates: { canonical: "/legal" },
};

/** Legal overview: PageHeader, then the documents as one ruled index beside a short note on drafts. */
export default function LegalIndexPage() {
  const docs = Object.entries(legalDocs);
  return (
    <>
      <PageHeader
        label="Terms and policies"
        title="Legal"
        standfirst="The terms on which the house sells, and how it looks after your information. Each document is written to be read, not skimmed past."
      />
      <Section aria-labelledby="legal-docs-h">
        <Split
          aside={
            <div className="legal-aside">
              <SectionHeading
                id="legal-docs-h"
                title="Documents"
                intro="Every document here is a working draft pending counsel review. The approved version will replace it at the same address."
              />
              <TextLink href="/contact">Ask the house about these terms</TextLink>
            </div>
          }
        >
          <ol className="legal-index">
            {docs.map(([slug, d], i) => (
              <li key={slug} className="legal-index__item">
                <NextLink href={`/legal/${slug}`} prefetch={false} className="legal-index__link">
                  <span aria-hidden="true" className="legal-index__num">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="legal-index__text">
                    <span className="legal-index__title type-card-title">{d.title}</span>
                    <span className="legal-index__summary">{d.summary}</span>
                    <span className="legal-index__meta">
                      Draft {d.version} · Revised{" "}
                      <time dateTime={d.updated}>{formatLegalDate(d.updated)}</time>
                    </span>
                  </span>
                  <span aria-hidden="true" className="legal-index__arrow">
                    →
                  </span>
                </NextLink>
              </li>
            ))}
          </ol>
        </Split>
      </Section>
    </>
  );
}
