import type { Metadata } from "next";
import { ABOUT_CRUMB, JournalCard } from "@/components/editorial";
import { CardGrid, PageHeader, Section } from "@/components/system";
import { getJournal } from "@/content";
export const metadata: Metadata = { title: "Journal", description: "Long reads on crafts, makers and materials." };
export default async function Page() {
  const posts = getJournal();
  return (
    <>
      <PageHeader breadcrumb={[ABOUT_CRUMB]} label="About Us" title="Journal" standfirst="Long reads on crafts, makers and materials." />
      <Section aria-label="Essays">
        {posts.length === 0 ? <p className="type-body">No essays yet.</p> : (
          <CardGrid max={3}>
            {posts.map((p, i) => <JournalCard key={p.slug} slug={p.slug} title={p.title} dek={p.dek} date={p.date} image={p.image} priority={i < 2} />)}
          </CardGrid>
        )}
      </Section>
    </>
  );
}
