import type { Metadata } from "next";
import { SiteChrome } from "@/components/layout/site-chrome";
import { NotFoundView } from "@/components/layout/not-found-view";
import { notFoundCopy } from "@/messages/en/shell";

export const metadata: Metadata = { title: notFoundCopy.metaTitle, robots: { index: false } };

/**
 * Unmatched URLs (outside every group, and the static export's 404.html): the same header, preview
 * line and footer as every page (RESTRUCTURE_PLAN §5), around the one 404 body.
 */
export default function RootNotFound() {
  return (
    <SiteChrome>
      <NotFoundView />
    </SiteChrome>
  );
}
