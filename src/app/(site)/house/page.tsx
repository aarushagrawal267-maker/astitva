import type { Metadata } from "next";
import { EditorialPage } from "@/components/editorial";
import { asset } from "@/lib/asset";
export const metadata: Metadata = { title: "The House", description: "Who ASTITVA is, how we work with makers, and what we will not do." };
export default function Page() {
  return (
    <EditorialPage eyebrow="The House" title="A house for India’s living crafts" dek="We commission, document and deliver work by named makers — slowly, and on their terms." image={{ src: asset("/demo/images/dhokra-horse/hero.webp"), alt: "A Dhokra brass horse", caption: "Dhokra horse, Bastar. Demonstration render." }}>
      <h2>How we work</h2>
      <p>Every piece is made to order or held in small editions. Makers set their own lead times and are paid on commission, not on sale.</p>
      <h2>What we will not do</h2>
      <p>We do not invent provenance, inflate scarcity or publish figures we cannot show records for.</p>
    </EditorialPage>
  );
}
