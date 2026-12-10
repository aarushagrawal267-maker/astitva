/**
 * /lab/3d — the 3D technical prototype (§21.2 "3D additions to Phase 1"): model-viewer on a piece-page
 * mock and the greybox room, with an on-page performance readout for the device measurements. Never
 * indexed; 404 in production.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Lab3D } from "./lab-3d";

export const metadata: Metadata = {
  title: "3D prototype",
  robots: { index: false, follow: false, nocache: true },
};

export default function Lab3DPage() {
  if (process.env["APP_ENV"] === "production") notFound();
  return <Lab3D />;
}
