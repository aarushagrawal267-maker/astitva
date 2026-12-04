import type { Metadata } from "next";
import { DemoRibbon } from "@/components/ui/demo-badge";
import {
  ColophonChapter,
  CommissionChapter,
  CraftsChapter,
  JournalChapter,
  PiecesOfTheHouse,
  PromiseChapter,
  ViewingRoomBand,
} from "@/components/home/chapters";
import { HomeHero } from "@/components/home/hero";
import { loadHome } from "@/components/home/home-data";
import { HomeMotion } from "@/components/home/home-motion";
import { Sutra } from "@/components/home/sutra";
import "@/components/home/home.css";

export const metadata: Metadata = {
  title: { absolute: "ASTITVA — Identity, made by hand" },
  description:
    "Pieces made to order by named Indian masters — signed, numbered and traceable for life. Delivered worldwide.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "ASTITVA — Identity, made by hand",
    description: "Pieces made to order by named Indian masters — signed, numbered and traceable for life.",
    type: "website",
  },
};

/**
 * Home (§3.2, §5B.2–5B.4): nine chapters "through the haveli", driven by the `home` block in House
 * mode. Budgets: no Motion, three.js, R3F or model-viewer; CSS plus one small observer island.
 */
export default async function HomePage() {
  const model = await loadHome();
  return (
    <div className="home" data-mode={model.mode}>
      <a href="#pieces" className="skip-link home-skip-pieces">
        Skip to the pieces
      </a>
      <HomeHero model={model} />
      <PromiseChapter anchor={model.anchor} mode={model.mode} />
      {model.anchor ? <Sutra record={model.anchor} mode={model.mode} /> : null}
      <PiecesOfTheHouse cards={model.pieces} />
      <ViewingRoomBand open={model.viewingRoomOpen} sizeMB={model.roomSizeMB} poster={model.roomPoster} />
      <CraftsChapter crafts={model.crafts} />
      <CommissionChapter />
      <JournalChapter posts={model.journal} />
      <ColophonChapter anchor={model.anchor} />
      <DemoRibbon className="home-demo-ribbon" />
      <HomeMotion />
    </div>
  );
}
