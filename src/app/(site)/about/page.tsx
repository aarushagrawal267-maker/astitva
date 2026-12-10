import type { Metadata } from "next";
import { ABOUT_STANDFIRST, AboutContent } from "./about-content";

export const metadata: Metadata = {
  title: "About Us",
  description: ABOUT_STANDFIRST,
};

export default function AboutPage() {
  return <AboutContent />;
}
