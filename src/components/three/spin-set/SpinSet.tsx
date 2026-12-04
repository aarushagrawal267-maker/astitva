"use client";

/** SpinSet — the simple 360° entry point for the piece page ({ frames, alt }); see SpinSetViewer. */
import { asset, isDemoAsset } from "@/lib/asset";
import { SpinSetViewer, type SpinSetViewerProps } from "./SpinSetViewer";

export interface SpinSetProps extends Omit<SpinSetViewerProps, "frames" | "alt"> {
  frames: string[];
  alt: string;
}

export function SpinSet({ frames, alt, ...rest }: SpinSetProps) {
  return <SpinSetViewer {...rest} frames={frames.map(asset)} alt={alt} isDemo={rest.isDemo ?? isDemoAsset(frames[0])} />;
}
