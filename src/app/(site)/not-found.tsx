import type { Metadata } from "next";
import { NotFoundView } from "@/components/layout/not-found-view";
import { notFoundCopy } from "@/messages/en/shell";

export const metadata: Metadata = { title: notFoundCopy.metaTitle, robots: { index: false } };

export default function SiteNotFound() {
  return <NotFoundView />;
}
