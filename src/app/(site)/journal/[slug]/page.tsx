import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ABOUT_CRUMB, AboutNav, Article, JournalCard, readingMinutes } from "@/components/editorial";
import { CardGrid, PageHeader, Section } from "@/components/system";
import { getJournal, getPost } from "@/content";

type Props = { params: Promise<{ slug: string }> };

/** A line from each essay, set as its pull quote. Quoted verbatim from the essay's own text. */
const PULL_QUOTES: Record<string, string> = {
  "what-lost-wax-means": "Variation is the record of the method, not a flaw.",
  "reading-a-handmade-surface": "Learning to see these marks is the easiest way to understand what you are buying and why it costs what it does.",
  "why-provenance-matters": "Provenance answers who made a piece, where, and with what.",
};

export async function generateStaticParams() {
  return getJournal().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = getPost((await params).slug);
  return post ? { title: post.title, description: post.dek } : { title: "Not found" };
}

/** /journal/[slug]: PageHeader, the essay (lede, pull quote, text), then more from the Journal. */
export default async function JournalPostPage({ params }: Props) {
  const post = getPost((await params).slug);
  if (!post) notFound();
  const [lede, ...body] = post.body;
  const quote = PULL_QUOTES[post.slug];
  const more = getJournal().filter((p) => p.slug !== post.slug).slice(0, 3);
  return (
    <>
      <PageHeader
        breadcrumb={[ABOUT_CRUMB, { label: "Journal", href: "/journal" }]}
        label="Journal"
        title={post.title}
        standfirst={post.dek}
        plate={{ src: post.image, alt: "", demo: true }}
      />
      <AboutNav current="/journal" />
      <Section aria-label="Essay">
        <article>
          <Article
            date={post.date}
            minutes={readingMinutes(post.body)}
            image={{ src: post.image, alt: "" }}
            lede={lede}
            {...(quote && body.length ? { quote } : {})}
          >
            {body.map((para) => (
              <p key={para}>{para}</p>
            ))}
          </Article>
        </article>
      </Section>
      {more.length ? (
        <Section
          tone="sandstone"
          aria-labelledby="more-essays"
          heading={{ id: "more-essays", title: "More from the Journal", action: { label: "All essays", href: "/journal" } }}
        >
          <CardGrid max={more.length >= 3 ? 3 : 2}>
            {more.map((p) => (
              <JournalCard key={p.slug} slug={p.slug} title={p.title} dek={p.dek} date={p.date} image={p.image} />
            ))}
          </CardGrid>
        </Section>
      ) : null}
    </>
  );
}
