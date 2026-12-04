/**
 * The single ambient declaration for <model-viewer> (§6.9 TypeScript): the element's API subset the
 * house uses and its JSX attributes. Components use the typed wrapper in PieceViewer3D, never the raw
 * element, so attribute typos fail at compile time.
 */
import type { DetailedHTMLProps, HTMLAttributes } from "react";

/** The documented model-viewer 4.x element API the viewer calls. */
export interface ModelViewerElement extends HTMLElement {
  src: string | null;
  poster: string | null;
  loaded: boolean;
  modelIsVisible: boolean;
  canActivateAR: boolean;
  cameraOrbit: string;
  cameraTarget: string;
  fieldOfView: string;
  orientation: string;
  exposure: number;
  dismissPoster(): void;
  showPoster(): void;
  activateAR(): Promise<void>;
  jumpCameraToGoal(): void;
  updateHotspot(config: { name: string; position?: string; normal?: string }): void;
  queryHotspot(name: string): { canvasPosition: { x: number; y: number; z: number }; facingCamera: boolean } | null;
  getDimensions(): { x: number; y: number; z: number };
  getBoundingBoxCenter(): { x: number; y: number; z: number };
}

/** Static configuration read by model-viewer before the first model loads. */
export interface ModelViewerStatic {
  dracoDecoderLocation: string;
  ktx2TranscoderLocation: string;
  meshoptDecoderLocation: string;
  lottieLoaderLocation: string;
}

/** Attributes accepted in JSX. String values, as for any custom element. */
export interface ModelViewerAttributes extends HTMLAttributes<ModelViewerElement> {
  src?: string;
  "ios-src"?: string;
  poster?: string;
  alt?: string;
  loading?: "auto" | "lazy" | "eager";
  reveal?: "auto" | "manual";
  "camera-controls"?: boolean;
  "disable-zoom"?: boolean;
  "disable-pan"?: boolean;
  "disable-tap"?: boolean;
  "touch-action"?: "pan-y" | "pan-x" | "none";
  "interaction-prompt"?: "auto" | "none";
  "camera-orbit"?: string;
  "camera-target"?: string;
  "field-of-view"?: string;
  "min-camera-orbit"?: string;
  "max-camera-orbit"?: string;
  "min-field-of-view"?: string;
  "max-field-of-view"?: string;
  "interpolation-decay"?: string;
  orientation?: string;
  "environment-image"?: string;
  "skybox-image"?: string;
  "tone-mapping"?: "neutral" | "aces" | "agx" | "reinhard" | "cineon" | "linear" | "none";
  exposure?: string;
  "shadow-intensity"?: string;
  "shadow-softness"?: string;
  "minimum-render-scale"?: string;
  ar?: boolean;
  "ar-modes"?: string;
  "ar-scale"?: "auto" | "fixed";
  "ar-placement"?: "floor" | "wall";
  "xr-environment"?: boolean;
}

declare module "react" {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- JSX intrinsic elements are declared in this namespace
  namespace JSX {
    interface IntrinsicElements {
      "model-viewer": DetailedHTMLProps<ModelViewerAttributes, ModelViewerElement>;
    }
  }
}
