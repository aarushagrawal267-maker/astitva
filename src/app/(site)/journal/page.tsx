import type { Metadata } from "next";
import { Container, DemoBadge, Link } from "@/components/ui";
import { getJournal } from "@/content";
export const metadata: Metadata = { title: "Journal", description: "Long reads on crafts, makers and materials." };
export default async function Page() {
  const posts = await getJournal();
  return (
    <Container className="py-16 md:py-24">
      <h1 className="type-h1">Journal</h1>
      {posts.length === 0 ? <p className="type-body mt-8">No essays yet.</p> : (
        <ul className="mt-12 grid gap-10 md:grid-cols-2">
          {posts.map((p) => (
            <li key={p.slug}>
              <article>
                <h2 className="type-h3"><Link variant="plain" href={`/journal/${p.slug}`}>{p.title}</Link></h2>
                <p className="type-caption mt-1"><time dateTime={p.date}>{p.date}</time> {p.isDemo ? <DemoBadge /> : null}</p>
                <p className="type-body mt-2">{p.dek}</p>
              </article>
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}
