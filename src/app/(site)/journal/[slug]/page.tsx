import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ABOUT_CRUMB, EditorialPage } from "@/components/editorial";
import { getJournal, getPost } from "@/content";
type Props = { params: Promise<{ slug: string }> };
export async function generateStaticParams() { return getJournal().map((p) => ({ slug: p.slug })); }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = getPost((await params).slug);
  return post ? { title: post.title, description: post.dek } : { title: "Not found" };
}
export default async function Page({ params }: Props) {
  const post = getPost((await params).slug);
  if (!post) notFound();
  return (
    <EditorialPage
      breadcrumb={[ABOUT_CRUMB, { label: "Journal", href: "/journal" }]}
      eyebrow="Journal"
      title={post.title}
      dek={post.dek}
      image={{ src: post.image, alt: "", demo: true }}
      related={[{ label: "All journal essays", href: "/journal" }]}
    >
      <p className="type-caption"><time dateTime={post.date}>{post.date}</time></p>
      {post.body.map((para, i) => <p key={i}>{para}</p>)}
    </EditorialPage>
  );
}
