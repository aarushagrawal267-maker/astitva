/**
 * Shared GLTF loader configuration for the R3F islands (§6.9 loaders): Meshopt (default codec, the
 * bundled ES-module decoder), Draco and KTX2 / Basis Universal, all self-hosted under the site's own
 * origin (public/vendor/3d, version-pinned) and decoding in web workers. One instance per page;
 * `releaseLoaders()` terminates the workers when the 3D island closes (§6.9 item 5).
 *
 * Only for src/components/three/** (the lint boundary keeps three out of every other route).
 */
import type { WebGLRenderer } from "three";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { asset } from "@/lib/asset";
import { VENDOR_3D } from "./vendor";

let draco: DRACOLoader | null = null;
let ktx2: KTX2Loader | null = null;

/** Configures a GLTFLoader (for R3F `useLoader(GLTFLoader, url, configureGLTFLoader(gl))`). */
export function configureGLTFLoader(renderer: WebGLRenderer | null) {
  return (loader: GLTFLoader): void => {
    draco ??= new DRACOLoader().setDecoderPath(asset(VENDOR_3D.draco)).setWorkerLimit(2);
    if (!ktx2) {
      ktx2 = new KTX2Loader().setTranscoderPath(asset(VENDOR_3D.basis)).setWorkerLimit(2);
      if (renderer) ktx2.detectSupport(renderer);
    }
    loader.setDRACOLoader(draco);
    loader.setKTX2Loader(ktx2);
    loader.setMeshoptDecoder(MeshoptDecoder);
  };
}

/** A standalone configured loader (for code outside React). */
export function createGLTFLoader(renderer: WebGLRenderer | null): GLTFLoader {
  const loader = new GLTFLoader();
  configureGLTFLoader(renderer)(loader);
  return loader;
}

/** Terminates the decoder and transcoder workers. Call when the 3D island unmounts. */
export function releaseLoaders(): void {
  draco?.dispose();
  ktx2?.dispose();
  draco = null;
  ktx2 = null;
}
