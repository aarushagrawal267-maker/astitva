/**
 * Loads the model-viewer custom element on intent (§6.9.1): an ES module chunk whose import registers
 * <model-viewer> as a side effect. Decoder locations are set before the import so model-viewer never
 * reaches a third-party CDN (§5A.6 self-hosting, §17 CSP). Browser-only; safe to call repeatedly.
 */
import { asset } from "@/lib/asset";
import { VENDOR_3D } from "../shared/vendor";

/** Decoder locations with the static export's base path (src/lib/asset.ts). */
const DECODERS = {
  dracoDecoderLocation: asset(VENDOR_3D.draco),
  ktx2TranscoderLocation: asset(VENDOR_3D.basis),
  meshoptDecoderLocation: asset(VENDOR_3D.meshopt),
} as const;
import type { ModelViewerStatic } from "./model-viewer-element";

let pending: Promise<void> | null = null;

export function loadModelViewer(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (pending) return pending;
  // model-viewer reads self.ModelViewerElement for its static configuration on first load.
  const w = window as unknown as { ModelViewerElement?: Partial<ModelViewerStatic> };
  w.ModelViewerElement = {
    ...w.ModelViewerElement,
    ...DECODERS,
  };
  pending = import("@google/model-viewer")
    .then(() => customElements.whenDefined("model-viewer"))
    .then(() => guardArSceneUpdate())
    .then(() => {
      const ctor = customElements.get("model-viewer") as unknown as Partial<ModelViewerStatic> | undefined;
      if (ctor) {
        ctor.dracoDecoderLocation = DECODERS.dracoDecoderLocation;
        ctor.ktx2TranscoderLocation = DECODERS.ktx2TranscoderLocation;
        ctor.meshoptDecoderLocation = DECODERS.meshoptDecoderLocation;
      }
    })
    .catch((error: unknown) => {
      pending = null;
      throw error;
    });
  return pending;
}

/** Warms the chunk on hover or focus of the 3D mode without waiting for it (§6.9.1). */
export function preloadModelViewer(): void {
  loadModelViewer().catch(() => {
    /* the tab will retry and fall back on open */
  });
}

const GUARDED = Symbol.for("astitva.arSceneUpdateGuard");

/**
 * model-viewer 4.4 bug: changing `orientation` or `scale` after load calls the AR renderer's onUpdateScene
 * even when no AR session is presenting, which then throws "Cannot read properties of null (reading 'add')"
 * on every turn of the piece. The guard lets it run only while a scene is presented in AR. Idempotent; also
 * called on each model load, as model-viewer replaces its renderer after a lost WebGL context.
 */
export async function guardArSceneUpdate(): Promise<void> {
  try {
    const { Renderer } = await import("@google/model-viewer/lib/three-components/Renderer.js");
    const ar = Renderer.singleton.arRenderer as unknown as {
      presentedScene: unknown;
      onUpdateScene: () => void;
      [GUARDED]?: true;
    };
    if (ar[GUARDED]) return;
    const update = ar.onUpdateScene;
    ar.onUpdateScene = () => {
      if (ar.presentedScene != null) update();
    };
    ar[GUARDED] = true;
  } catch {
    /* model-viewer's internals moved: leave it as it is */
  }
}
