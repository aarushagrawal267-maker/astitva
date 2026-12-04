"use client";

/** SpinSet — the simple 360° entry point for the piece page ({ frames, alt }); see SpinSetViewer. */
import { SpinSetViewer, type SpinSetViewerProps } from "./SpinSetViewer";

export interface SpinSetProps extends Omit<SpinSetViewerProps, "frames" | "alt"> {
  frames: string[];
  alt: string;
}

export function SpinSet({ frames, alt, ...rest }: SpinSetProps) {
  return <SpinSetViewer {...rest} frames={frames} alt={alt} isDemo={rest.isDemo ?? frames[0]?.startsWith("/demo/") ?? false} />;
}
