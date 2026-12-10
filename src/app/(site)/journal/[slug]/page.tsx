import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ABOUT_CRUMB, AboutNav, Article, JournalCard, isDemoRender, readingMinutes } from "@/components/editorial";
import { CardGrid, PageHeader, Section } from "@/components/system";
import { getJournal, getPost } from "@/content";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return getJournal().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = getPost((await params).slug);
  return post ? { title: post.title, description: post.dek } : { title: "Not found" };
}

/**
 * /journal/[slug]: PageHeader, the essay (lede, then text), then more from the Journal. No margin pull
 * quote: it only repeated a line the reader meets in the text.
 */
export default async function JournalPostPage({ params }: Props) {
  const post = getPost((await params).slug);
  if (!post) notFound();
  const [lede, ...body] = post.body;
  const more = getJournal().filter((p) => p.slug !== post.slug).slice(0, 3);
  return (
    <>
      <PageHeader
        breadcrumb={[ABOUT_CRUMB, { label: "Journal", href: "/journal" }]}
        title={post.title}
        standfirst={post.dek}
        plate={{ src: post.cover, alt: "", demo: isDemoRender(post.cover) }}
      />
      <AboutNav current="/journal" />
      <Section aria-label="Essay">
        <article>
          <Article
            date={post.date}
            minutes={readingMinutes(post.body)}
            image={{ src: post.cover, alt: "" }}
            lede={lede}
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
              <JournalCard key={p.slug} slug={p.slug} title={p.title} dek={p.dek} date={p.date} cover={p.cover} />
            ))}
          </CardGrid>
        </Section>
      ) : null}
    </>
  );
}
