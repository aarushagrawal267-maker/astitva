import type { Metadata } from "next";
import { AboutContent } from "./about-content";

export const metadata: Metadata = {
  title: "About Us",
  description: "ASTITVA is a house of provenance: every piece is made to order by a named Indian master and carries that maker’s identity for life.",
};

export default function AboutPage() {
  return <AboutContent />;
}
