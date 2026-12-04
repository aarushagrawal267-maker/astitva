/**
 * Explicit GPU memory cleanup (§6.9 item 5): client-side navigation keeps the JS heap alive, so every
 * geometry, material and texture loaded outside React's ownership is disposed on exit, then the
 * renderer and its context. A development-only check logs the renderer's memory counters, which
 * must return to zero.
 */
import type { Material, Object3D, Texture, WebGLRenderer } from "three";

function isTexture(value: unknown): value is Texture {
  return typeof value === "object" && value !== null && (value as { isTexture?: boolean }).isTexture === true;
}

/** Disposes a material and every texture it references (any map slot, uniforms included). */
export function disposeMaterial(material: Material, seen = new Set<unknown>()): void {
  if (seen.has(material)) return;
  seen.add(material);
  for (const value of Object.values(material as unknown as Record<string, unknown>)) {
    if (isTexture(value) && !seen.has(value)) {
      seen.add(value);
      value.dispose();
    }
  }
  const uniforms = (material as unknown as { uniforms?: Record<string, { value: unknown }> }).uniforms;
  if (uniforms) {
    for (const u of Object.values(uniforms)) {
      if (isTexture(u.value) && !seen.has(u.value)) {
        seen.add(u.value);
        u.value.dispose();
      }
    }
  }
  material.dispose();
}

/** Disposes geometries, materials and textures under `root`. Returns how many objects were released. */
export function disposeObject3D(root: Object3D): { geometries: number; materials: number } {
  const seen = new Set<unknown>();
  let geometries = 0;
  let materials = 0;
  root.traverse((obj) => {
    const mesh = obj as Object3D & { geometry?: { dispose(): void }; material?: Material | Material[] };
    if (mesh.geometry && !seen.has(mesh.geometry)) {
      seen.add(mesh.geometry);
      mesh.geometry.dispose();
      geometries++;
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const m of mats) {
      if (!seen.has(m)) {
        disposeMaterial(m, seen);
        materials++;
      }
    }
  });
  return { geometries, materials };
}

/** Releases the renderer and its WebGL context (call after the scene is disposed). */
export function disposeRenderer(renderer: WebGLRenderer): void {
  renderer.renderLists.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
}

/** Development check: renderer memory counters after exit (must be zero). */
export function logMemoryCounters(renderer: WebGLRenderer, label: string): void {
  if (process.env.NODE_ENV === "production") return;
  const { geometries, textures } = renderer.info.memory;
  const message = `[3d] ${label}: geometries=${geometries} textures=${textures}`;
  if (geometries > 0 || textures > 0) console.warn(`${message} (expected 0 after disposal)`);
  else console.info(message);
}
