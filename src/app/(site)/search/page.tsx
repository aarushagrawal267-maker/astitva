import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, Section } from "@/components/system";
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
      <PageHeader
        label="Search"
        title="Search the house"
        actions={
          <Suspense fallback={<SearchForm q="" tab="pieces" />}>
            <SearchFormLive />
          </Suspense>
        }
      />
      <Section aria-labelledby="results-heading">
        <Suspense fallback={<p className="cat-count">Searching</p>}>
          <SearchResults />
        </Suspense>
      </Section>
    </>
  );
}
