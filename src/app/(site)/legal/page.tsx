import type { Metadata } from "next";
import { CardGrid, PageHeader, Section, TextCard } from "@/components/system";
import { legalDocs } from "./docs";
export const metadata: Metadata = { title: "Legal", description: "Terms, privacy and cookies." };
export default function Page() {
  return (
    <>
      <PageHeader label="Legal" title="Legal" standfirst="All documents below are drafts pending counsel review." />
      <Section aria-label="Documents">
        <CardGrid>
          {Object.entries(legalDocs).map(([k, d]) => (
            <TextCard key={k} title={d.title} link={{ label: "Read", href: `/legal/${k}` }}>
              <p>Draft {d.version}, revised {d.updated}.</p>
            </TextCard>
          ))}
        </CardGrid>
      </Section>
    </>
  );
}
