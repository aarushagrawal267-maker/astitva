/**
 * Piece-page 3D island (§6.9 island 1). Import only from piece pages and the 3D lab: the model-viewer
 * chunk itself loads on intent (dynamic import inside PieceViewer3D), so this entry stays small.
 */
export { PieceViewer, type PieceViewerProps } from "./PieceViewer";
export { PieceViewer3D, type PieceModel3D, type PieceViewer3DProps, type PieceViewerFallbackReason, type PieceViewerMetrics } from "./PieceViewer3D";
export { preloadModelViewer } from "./load-model-viewer";
export { arLine, honestyChip, honestyLabel, IMPRESSION_HONESTY_LABEL, orbitLimits, type DisplayType, type ModelLabelKind } from "./viewer-logic";
export type { ArRecord } from "./ar";
