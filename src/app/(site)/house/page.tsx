import type { Metadata } from "next";
import { AboutContent } from "../about/about-content";

/**
 * /house is the older address of About Us. A static export cannot redirect, so it renders the same
 * page and points search engines at /about.
 */
export const metadata: Metadata = {
  title: "About Us",
  description: "ASTITVA is a house of provenance: every piece is made to order by a named Indian master and carries that maker’s identity for life.",
  alternates: { canonical: "/about" },
};

export default function HousePage() {
  return <AboutContent />;
}
