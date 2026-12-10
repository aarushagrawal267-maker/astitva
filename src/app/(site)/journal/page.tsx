import type { Metadata } from "next";
import { ABOUT_CRUMB, AboutNav, JournalCard, JournalLead, NextChapter, readingMinutes } from "@/components/editorial";
import { CardGrid, PageHeader, Section, SectionHeading } from "@/components/system";
import { getJournal } from "@/content";

export const metadata: Metadata = { title: "Journal", description: "Long reads on crafts, makers and materials." };

/** /journal: the newest essay set large, then the others in a grid. Each essay is one link. */
export default function JournalPage() {
  const [lead, ...rest] = getJournal();
  return (
    <>
      <PageHeader
        breadcrumb={[ABOUT_CRUMB]}
        title="Journal"
        standfirst="Long reads on crafts, makers and materials: how a piece is made, how to read its surface, and why its record matters."
      />
      <AboutNav current="/journal" />
      <Section aria-label="Essays">
        {lead ? (
          <>
            <JournalLead slug={lead.slug} title={lead.title} dek={lead.dek} date={lead.date} cover={lead.cover} minutes={readingMinutes(lead.body)} />
            {rest.length ? (
              <div className="mt-16 border-t border-line pt-10 lg:mt-24 lg:pt-12">
                <SectionHeading as="h2" title="Earlier essays" />
                <CardGrid max={rest.length >= 3 ? 3 : 2}>
                  {rest.map((p) => (
                    <JournalCard key={p.slug} slug={p.slug} title={p.title} dek={p.dek} date={p.date} cover={p.cover} />
                  ))}
                </CardGrid>
              </div>
            ) : null}
          </>
        ) : (
          <p className="type-body-l m-0 max-w-[60ch] text-text-muted">The first essays are being written. They will appear here.</p>
        )}
      </Section>
      <NextChapter current="/journal" />
    </>
  );
}
