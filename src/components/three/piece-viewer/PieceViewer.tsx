"use client";

/**
 * PieceViewer — the simple entry point the piece page uses. Wraps PieceViewer3D with house defaults
 * when the page only knows the file, poster, size and height. Pass the optional fields as soon as the
 * media3d DTO provides them (display type, sacred flag, honesty label, dimensions, AR record, stand).
 */
import type { ReactNode } from "react";
import { asset, isDemoAsset } from "@/lib/asset";
import type { ArRecord } from "./ar";
import { PieceViewer3D, type PieceModel3D, type PieceViewer3DProps } from "./PieceViewer3D";
import type { DisplayType, ModelLabelKind } from "./viewer-logic";

export interface PieceViewerProps {
  glb: string;
  poster: string;
  alt: string;
  /** File size in megabytes (decimal), shown on the "Load the 3D model · [size]" opt-in. */
  sizeMB: number;
  heightCm: number;
  /* optional, from the media3d DTO */
  widthCm?: number;
  depthCm?: number;
  displayType?: DisplayType;
  isSacred?: boolean;
  allowFullRotation?: boolean;
  label?: ModelLabelKind;
  scannedOn?: string;
  /** Demo models (served from /demo/) default to true; the DEMO badge then sits in the viewer corner. */
  isDemo?: boolean;
  arSrc?: string;
  iosSrc?: string;
  ar?: ArRecord;
  stand?: PieceModel3D["stand"];
  descriptionId?: string;
  active?: boolean;
  fallback?: ReactNode;
  fallbackName?: string;
  onFallback?: PieceViewer3DProps["onFallback"];
  onMetrics?: PieceViewer3DProps["onMetrics"];
  aspect?: number;
  className?: string;
}

export function PieceViewer({
  glb,
  poster,
  alt,
  sizeMB,
  heightCm,
  widthCm,
  depthCm,
  displayType = "VESSEL",
  isSacred = false,
  allowFullRotation = false,
  label = "representative",
  scannedOn,
  isDemo,
  arSrc,
  iosSrc,
  ar,
  stand = null,
  descriptionId,
  active = true,
  fallback,
  fallbackName,
  onFallback,
  onMetrics,
  aspect,
  className,
}: PieceViewerProps) {
  const heightMm = Math.round(heightCm * 10);
  // Without measured footprint data, assume a footprint a little narrower than the height.
  const widthMm = Math.round((widthCm ?? heightCm * 0.85) * 10);
  const depthMm = Math.round((depthCm ?? widthCm ?? heightCm * 0.85) * 10);
  const model: PieceModel3D = {
    // Raw public/ paths get the static export's base path (src/lib/asset.ts).
    src: asset(glb),
    arSrc: arSrc === undefined ? undefined : asset(arSrc),
    iosSrc: iosSrc === undefined ? undefined : asset(iosSrc),
    poster: asset(poster),
    alt,
    descriptionId,
    fileSizeBytes: Math.round(sizeMB * 1_000_000),
    piece: { heightMm, widthMm, depthMm },
    displayType,
    isSacred,
    allowFullRotation,
    label,
    scannedOn,
    isDemo: isDemo ?? isDemoAsset(glb),
    stand,
    ar,
  };
  return (
    <PieceViewer3D
      model={model}
      active={active}
      fallback={fallback}
      {...(fallbackName ? { fallbackName } : {})}
      {...(onFallback ? { onFallback } : {})}
      {...(onMetrics ? { onMetrics } : {})}
      {...(aspect ? { aspect } : {})}
      {...(className ? { className } : {})}
    />
  );
}
