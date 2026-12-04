import type { Metadata } from "next";
import { Container, DemoBadge, Link } from "@/components/ui";
import { getJournal } from "@/content";
import { asset } from "@/lib/asset";
export const metadata: Metadata = { title: "Journal", description: "Long reads on crafts, makers and materials." };
const PLATES = ["bell-metal-lota", "bidri-vase", "dhokra-lamp", "blue-pottery-bowl", "kalamkari-wall-hanging", "channapatna-spinning-top"];
export default async function Page() {
  const posts = getJournal();
  return (
    <Container className="py-16 md:py-24">
      <h1 className="type-h1">Journal</h1>
      {posts.length === 0 ? <p className="type-body mt-8">No essays yet.</p> : (
        <ul className="mt-12 grid gap-x-10 gap-y-16 md:grid-cols-2 lg:grid-cols-3">
          {posts.map((p, i) => (
            <li key={p.slug}>
              <article>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={asset(`/demo/images/${PLATES[i % PLATES.length]}/detail-1.webp`)} alt="" loading={i < 2 ? "eager" : "lazy"} className="mb-6 aspect-[3/2] w-full bg-[#ece3d4] object-cover" />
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
