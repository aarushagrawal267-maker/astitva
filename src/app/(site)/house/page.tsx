import type { Metadata } from "next";
import { ABOUT_STANDFIRST, AboutContent } from "../about/about-content";

/**
 * /house is the older address of About Us. A static export cannot redirect, so it renders the same
 * page and points search engines at /about.
 */
export const metadata: Metadata = {
  title: "About Us",
  description: ABOUT_STANDFIRST,
  alternates: { canonical: "/about" },
};

export default function HousePage() {
  return <AboutContent />;
}
