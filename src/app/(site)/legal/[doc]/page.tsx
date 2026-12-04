import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LegalDocument } from "@/components/editorial";
import { legalDocs } from "../docs";
type Props = { params: Promise<{ doc: string }> };
export function generateStaticParams() { return Object.keys(legalDocs).map((doc) => ({ doc })); }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = legalDocs[(await params).doc];
  return { title: d ? `${d.title} (draft)` : "Not found", robots: { index: false } };
}
export default async function Page({ params }: Props) {
  const d = legalDocs[(await params).doc];
  if (!d) notFound();
  return <LegalDocument {...d} />;
}
