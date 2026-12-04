import type { Metadata } from "next";
import { EditorialPage } from "@/components/editorial";
export const metadata: Metadata = { title: "Questions", description: "Orders, lead times, shipping, returns and certificates." };
const faqs = [
  ["Why do pieces take weeks?", "Most work is made to order. The lead time on each piece is set by its maker."],
  ["Can I return a piece?", "Returns terms are being finalised and will appear in the legal pages once approved."],
  ["Do you ship outside India?", "Not yet. We will say so here when we do."],
  ["How do I check a certificate?", "Enter the code printed on your certificate on the verify page."],
];
export default function Page() {
  return (
    <EditorialPage eyebrow="Help" title="Questions" dek="Can’t find an answer? Write to us from the contact page.">
      {faqs.map(([q, a]) => (
        <details key={q}><summary className="type-h4 cursor-pointer">{q}</summary><p>{a}</p></details>
      ))}
    </EditorialPage>
  );
}
