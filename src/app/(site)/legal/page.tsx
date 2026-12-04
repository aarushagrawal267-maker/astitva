import type { Metadata } from "next";
import { Container, Link } from "@/components/ui";
import { legalDocs } from "./docs";
export const metadata: Metadata = { title: "Legal", description: "Terms, privacy and cookies." };
export default function Page() {
  return (
    <Container width="text" className="py-16 md:py-24">
      <h1 className="type-h1">Legal</h1>
      <p className="type-body mt-4">All documents below are drafts pending counsel review.</p>
      <ul className="mt-8 grid gap-3">{Object.entries(legalDocs).map(([k, d]) => <li key={k}><Link href={`/legal/${k}`}>{d.title}</Link></li>)}</ul>
    </Container>
  );
}
