import type { Metadata } from "next";
import { Suspense } from "react";
import { Container, DemoRibbon } from "@/components/ui";
import "@/components/catalogue/catalogue.css";
import { SearchForm, SearchFormLive, SearchResults } from "./search-client";

export const metadata: Metadata = {
  title: "Search",
  description: "Find pieces, crafts, makers and journal stories.",
  robots: { index: false, follow: true },
};

/** Static shell; the query (?q=, ?type=, filters) is read in the browser (./search-client.tsx). */
export default function SearchPage() {
  return (
    <>
      <DemoRibbon />
      <Container className="cat-page">
        <header className="flex flex-col gap-6">
          <h1 className="cat-h1">Search the house</h1>
          <Suspense fallback={<SearchForm q="" tab="pieces" />}>
            <SearchFormLive />
          </Suspense>
        </header>
        <Suspense fallback={<p className="cat-count">Searching</p>}>
          <SearchResults />
        </Suspense>
      </Container>
    </>
  );
}
