import type { Metadata } from "next";
import { Suspense } from "react";
import { Container, DemoRibbon } from "@/components/ui";
import { AtlasBody, AtlasView } from "./atlas-body";

export const metadata: Metadata = {
  title: "The Craft Atlas",
  description: "India's crafts, place by place: the regions, the makers and the pieces of the house.",
  alternates: { canonical: "/crafts" },
};

/** Static shell; ?craft= and ?family= are read in the browser (./atlas-body.tsx). */
export default function CraftsPage() {
  return (
    <>
      <DemoRibbon />
      <Container className="py-12 sm:py-20">
        <h1 className="font-serif text-4xl sm:text-6xl">The Craft Atlas</h1>
        <p className="mt-4 max-w-[60ch]">Each craft here is chosen with the people who practise it, in the place it belongs to. Only regions we have confirmed with a maker are marked.</p>
      </Container>
      <Suspense fallback={<AtlasView active={undefined} family={undefined} />}>
        <AtlasBody />
      </Suspense>
    </>
  );
}
