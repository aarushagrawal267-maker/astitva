/**
 * Self-hosted, version-pinned decoder and transcoder locations (§5A.6 formats and delivery, §6.9
 * loaders, §17 CSP: no third-party script origins). Files are copied from node_modules by
 * `node scripts/3d/copy-decoders.mjs` into public/vendor/3d/; vendor.test.ts asserts these paths
 * match the generated public/vendor/3d/versions.json, so an upgrade cannot silently 404.
 *
 * Import-free on purpose: model-viewer, R3F loaders and Node scripts all read it.
 */
export const VENDOR_3D = {
  three: "0.187.0",
  meshoptimizer: "1.3.0",
  modelViewer: "4.4.0",
  /** Directory for THREE.DRACOLoader#setDecoderPath and ModelViewerElement.dracoDecoderLocation. */
  draco: "/vendor/3d/three-r187/draco/gltf/",
  /** Directory for KTX2Loader#setTranscoderPath and ModelViewerElement.ktx2TranscoderLocation. */
  basis: "/vendor/3d/three-r187/basis/",
  /** Classic-script Meshopt decoder for ModelViewerElement.meshoptDecoderLocation (R3F bundles the ES module). */
  meshopt: "/vendor/3d/meshoptimizer-1.3.0/meshopt_decoder.js",
} as const;

/** CSP additions the 3D islands need (coordinated with §17): WebAssembly decoders run in blob: workers. */
export const VENDOR_3D_CSP = {
  "worker-src": ["'self'", "blob:"],
  "script-src": ["'self'", "'wasm-unsafe-eval'"],
} as const;
