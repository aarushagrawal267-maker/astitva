import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DemoBadge } from "@/components/ui";
import { EditorialPage } from "@/components/editorial";
import { getJournal, getPost } from "@/content";
type Props = { params: Promise<{ slug: string }> };
export async function generateStaticParams() { return (await getJournal()).map((p) => ({ slug: p.slug })); }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await getPost((await params).slug);
  return post ? { title: post.title, description: post.dek } : { title: "Not found" };
}
export default async function Page({ params }: Props) {
  const post = await getPost((await params).slug);
  if (!post) notFound();
  return (
    <EditorialPage eyebrow="Journal" title={post.title} dek={post.dek} badge={post.isDemo ? <DemoBadge /> : null}>
      <p className="type-caption"><time dateTime={post.date}>{post.date}</time></p>
      {post.body.map((para, i) => <p key={i}>{para}</p>)}
    </EditorialPage>
  );
}
