// ASTITVA demo studio: a small three.js render harness for the demonstration renders.
//
// Technique (offline stills, not the live viewer): progressive accumulation of many frames.
// Each frame jitters the sub-pixel position, samples the key light over the area of a large softbox
// and adds one shadowed "sky" light drawn from the hemisphere, so the averaged image has soft
// area-light shadows and true ambient occlusion (contact shadows, darker hollows) without any
// screen-space tricks. Unoccluded image-based diffuse light is scaled down (it has no occlusion);
// image-based specular stays at full strength so metal reflects a real studio: a large key softbox,
// a bounce card, a rim strip and a dark flag that gives polished brass its form.
//
// The seamless ground is composited as a shadow catcher: ground = --paper × (lit / unoccluded),
// so the plate's background is exactly --paper (#FBF8F2) wherever no shadow falls, and the image
// sits seamlessly on the site's paper mounts. Tone mapping: Khronos PBR Neutral (§5A.5.5).
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

const params = new URLSearchParams(location.search);
const IBL_DIFFUSE = Number(params.get("ibl") ?? 0.3);
THREE.ShaderChunk.lights_fragment_maps =
  `#ifndef IBL_DIFFUSE_SCALE\n#define IBL_DIFFUSE_SCALE ${IBL_DIFFUSE.toFixed(3)}\n#endif\n` +
  THREE.ShaderChunk.lights_fragment_maps.replace(
    "iblIrradiance += getIBLIrradiance( geometryNormal );",
    "iblIrradiance += getIBLIrradiance( geometryNormal ) * IBL_DIFFUSE_SCALE;",
  );

const canvas = document.getElementById("c");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, alpha: false });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.NoToneMapping;
renderer.setClearColor(0x000000, 0);
const maxAniso = renderer.capabilities.getMaxAnisotropy();

const PAPER = new THREE.Color("#FBF8F2"); // linear working space
const scene = new THREE.Scene();
const pivot = new THREE.Group();
scene.add(pivot);
const groundMat = new THREE.MeshStandardMaterial({ color: PAPER, roughness: 1, metalness: 0 });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), groundMat);
ground.receiveShadow = true;
scene.add(ground);

const key = new THREE.DirectionalLight(0xffffff, 1);
const sky = new THREE.DirectionalLight(0xffffff, 1);
const rim = new THREE.DirectionalLight(0xffffff, 0);
for (const L of [key, sky]) {
  L.castShadow = true;
  scene.add(L, L.target);
}
scene.add(rim, rim.target);
key.shadow.mapSize.set(2048, 2048);
sky.shadow.mapSize.set(1024, 1024);

const camera = new THREE.PerspectiveCamera(22, 0.8, 0.01, 100);
const white = new THREE.MeshBasicMaterial({ color: 0xffffff });

let piece = null; // { root, flat, radius, centre, box }
let rig = null; // light rig in world space for the current piece

/* ------------------------------------------------------------ quad passes */
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quadGeo = new THREE.PlaneGeometry(2, 2);
const vs = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const addMat = new THREE.ShaderMaterial({
  uniforms: { tex: { value: null } },
  vertexShader: vs,
  fragmentShader: "uniform sampler2D tex; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(tex, vUv).rgb, 1.0); }",
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.OneFactor,
  blendDstAlpha: THREE.OneFactor,
  depthTest: false,
  depthWrite: false,
});
const compMat = new THREE.ShaderMaterial({
  uniforms: {
    accA: { value: null }, accB: { value: null }, accM: { value: null },
    nA: { value: 1 }, nB: { value: 1 }, nM: { value: 1 },
    exposure: { value: 1 }, paper: { value: new THREE.Vector3(PAPER.r, PAPER.g, PAPER.b) },
    seed: { value: 0 },
  },
  vertexShader: vs,
  fragmentShader: /* glsl */ `
    uniform sampler2D accA, accB, accM; uniform float nA, nB, nM, exposure, seed; uniform vec3 paper;
    varying vec2 vUv;
    vec3 neutral(vec3 color) {
      const float StartCompression = 0.8 - 0.04; const float Desaturation = 0.15;
      float x = min(color.r, min(color.g, color.b));
      float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
      color -= offset;
      float peak = max(color.r, max(color.g, color.b));
      if (peak < StartCompression) return color;
      float d = 1. - StartCompression;
      float newPeak = 1. - d * d / (peak + d - StartCompression);
      color *= newPeak / peak;
      float g = 1. - 1. / (Desaturation * (peak - newPeak) + 1.);
      return mix(color, vec3(newPeak), g);
    }
    vec3 toSRGB(vec3 c) { c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - 0.055, step(0.0031308, c)); }
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + seed) * 43758.5453); }
    void main() {
      vec3 A = texture2D(accA, vUv).rgb / nA;
      vec3 B = texture2D(accB, vUv).rgb / nB;
      float m = clamp(texture2D(accM, vUv).r / nM, 0., 1.);
      vec3 ratio = B.g > 1e-5 ? clamp(A / max(B, vec3(1e-5)), 0., 1.) : vec3(1.);
      vec3 groundC = paper * ratio;
      vec3 obj = neutral(A * exposure);
      vec3 c = toSRGB(mix(groundC, obj, m));
      c += (hash(gl_FragCoord.xy) - 0.5) / 255.;
      gl_FragColor = vec4(c, 1.);
    }`,
  depthTest: false,
  depthWrite: false,
});
const quadScene = new THREE.Scene();
const quad = new THREE.Mesh(quadGeo, addMat);
quad.frustumCulled = false;
quadScene.add(quad);

function makeRT(w, h, type) {
  return new THREE.WebGLRenderTarget(w, h, { type, format: THREE.RGBAFormat, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
}
let rts = null;
function ensureTargets(w, h) {
  if (rts && rts.w === w && rts.h === h) return rts;
  if (rts) for (const k of ["S", "A", "B", "M"]) rts[k].dispose();
  rts = { w, h, S: makeRT(w, h, THREE.HalfFloatType), A: makeRT(w, h, THREE.FloatType), B: makeRT(w, h, THREE.FloatType), M: makeRT(w, h, THREE.FloatType) };
  return rts;
}
function clearRT(rt) {
  renderer.setRenderTarget(rt);
  renderer.setClearColor(0x000000, 0);
  renderer.clear(true, true, true);
}
function accumulate(src, dst) {
  quad.material = addMat;
  addMat.uniforms.tex.value = src.texture;
  renderer.setRenderTarget(dst);
  renderer.autoClear = false;
  renderer.render(quadScene, quadCam);
  renderer.autoClear = true;
}

/* -------------------------------------------------------------- sampling */
function halton(i, b) {
  let f = 1, r = 0;
  while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); }
  return r;
}
const deg = Math.PI / 180;
/** Direction for azimuth (0 = +Z front, negative = viewer's left) and elevation (deg). */
function dirFrom(az, el) {
  return new THREE.Vector3(Math.sin(az * deg) * Math.cos(el * deg), Math.sin(el * deg), Math.cos(az * deg) * Math.cos(el * deg));
}

/* ------------------------------------------------------------ environment */
const pmrem = new THREE.PMREMGenerator(renderer);
function buildEnvironment(r) {
  const env = new THREE.Scene();
  // Gradient dome: warm paper floor, ivory-lime walls, slightly cooler ceiling (all linear radiance).
  const dome = new THREE.SphereGeometry(20, 64, 32);
  const colors = [];
  const pos = dome.attributes.position;
  const floor = new THREE.Color("#F6EFE3"), wall = new THREE.Color("#EDE5D6"), ceil = new THREE.Color("#E4E2DD");
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 20;
    let flat = r.flat ? pos.getZ(i) / 20 : y; // for wall pieces the "floor" is the wall behind
    if (y < 0) c.copy(floor).multiplyScalar(r.floorLevel);
    else c.copy(wall).lerp(ceil, Math.min(1, y * 1.4)).multiplyScalar(r.wallLevel * (1 - 0.35 * y));
    if (r.flat && flat < -0.2) c.multiplyScalar(1.1);
    colors.push(c.r, c.g, c.b);
  }
  dome.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  env.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const card = (az, el, w, h, color, level, dist = 14) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(level), side: THREE.DoubleSide }));
    m.position.copy(dirFrom(az, el).multiplyScalar(dist));
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  // Key softbox (matches the shadowed key light direction), neutral 4500–5000 K.
  card(r.keyAz, r.keyEl, 7.5, 7.5, "#FFF8EE", r.keyEnv);
  // Large white bounce card camera-right (soft fill reflections).
  card(r.camAz + 62, 8, 9, 10, "#F7F1E6", 1.25);
  // Rim strip high behind, opposite the key: a thin highlight that separates metal from the ground.
  card(r.camAz + 150, 35, 1.6, 9, "#FFFFFF", 3.2);
  // Overhead scrim.
  card(r.camAz - 20, 78, 10, 6, "#FBF7F0", 1.6);
  // Dark flags: polished metal needs dark reflections to read as form, not as a flat yellow.
  card(r.camAz + 105, 2, 9, 9, "#2a2522", 0.06, 12);
  card(r.camAz - 150, 8, 10, 8, "#2a2522", 0.08, 12);
  const rt = pmrem.fromScene(env, 0.0, 0.1, 100);
  env.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return rt.texture;
}

/* ----------------------------------------------------------------- loading */
const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

async function load(url, opts = {}) {
  if (piece) {
    pivot.remove(piece.root);
    piece.root.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); for (const k in o.material) if (o.material[k]?.isTexture) o.material[k].dispose(); o.material.dispose(); } });
  }
  const gltf = await loader.loadAsync(url);
  const root = gltf.scene;
  root.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      for (const k of ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap"]) if (o.material[k]) o.material[k].anisotropy = maxAniso;
      o.material.envMapIntensity = opts.envIntensity ?? 1;
    }
  });
  pivot.add(root);
  pivot.rotation.set(0, 0, 0);
  const box = new THREE.Box3().setFromObject(root);
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  const flat = !!opts.flat;
  piece = { root, flat, box, radius: sphere.radius, centre: sphere.center.clone() };
  // Ground: floor plane for standing pieces; a wall 6 mm behind for wall-hung (flat) pieces.
  if (flat) {
    ground.rotation.set(0, 0, 0);
    ground.position.set(0, 0, box.min.z - (opts.wallGap ?? 0.006));
  } else {
    ground.rotation.set(-Math.PI / 2, 0, 0);
    ground.position.set(0, box.min.y, 0);
  }
  const camAz = opts.camAz ?? -28;
  rig = {
    flat,
    camAz,
    keyAz: flat ? (opts.keyAz ?? -48) : camAz - 38,
    keyEl: flat ? (opts.keyEl ?? 38) : (opts.keyEl ?? 40),
    keyEnv: opts.keyEnv ?? 5.5,
    floorLevel: opts.floorLevel ?? 0.62,
    wallLevel: opts.wallLevel ?? 0.5,
    keyIntensity: opts.keyIntensity ?? 2.5,
    skyIntensity: opts.skyIntensity ?? 1.7,
    keySpread: opts.keySpread ?? 10,
    exposureBias: opts.exposureBias ?? 0.9,
  };
  if (scene.environment) scene.environment.dispose();
  scene.environment = buildEnvironment(rig);
  const R = piece.radius;
  for (const [L, s] of [[key, 1.25], [sky, 1.6]]) {
    const cam = L.shadow.camera;
    cam.left = -R * s; cam.right = R * s; cam.top = R * s; cam.bottom = -R * s;
    cam.near = 0.001; cam.far = R * 12;
    cam.updateProjectionMatrix();
    L.shadow.bias = -0.00015;
    L.shadow.normalBias = R * 0.006;
  }
  return { box: { min: box.min.toArray(), max: box.max.toArray() }, radius: R };
}

/* ----------------------------------------------------------------- framing */
function framingPoints(rotations) {
  const b = piece.box;
  const pts = [];
  for (const rot of rotations) {
    const m = new THREE.Matrix4().makeRotationY(rot);
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) pts.push(new THREE.Vector3(x, y, z).applyMatrix4(m));
  }
  return pts;
}

/** Place the camera: hero framing fits the piece to `fill` of the frame height. */
function placeCamera(view, w, h) {
  camera.aspect = w / h;
  camera.fov = view.fov ?? 22;
  camera.clearViewOffset();
  const target = view.target ? new THREE.Vector3(...view.target) : piece.box.getCenter(new THREE.Vector3());
  const dir = dirFrom(view.azimuth ?? -28, view.elevation ?? 16);
  const tanHalf = Math.tan((camera.fov * deg) / 2);
  let dist;
  let shift = [0, 0];
  if (view.height) {
    dist = view.height / 2 / tanHalf;
    camera.position.copy(target).addScaledVector(dir, dist);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
  } else {
    const rots = view.fitRotations ?? [0];
    const pts = framingPoints(rots);
    dist = (piece.radius * 2) / (2 * tanHalf * (view.fill ?? 0.55));
    for (let it = 0; it < 8; it++) {
      camera.position.copy(target).addScaledVector(dir, dist);
      camera.lookAt(target);
      camera.updateMatrixWorld();
      camera.updateProjectionMatrix();
      let y0 = 1e9, y1 = -1e9, x0 = 1e9, x1 = -1e9;
      for (const p of pts) { const q = p.clone().project(camera); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); }
      const fillH = (y1 - y0) / 2, fillW = (x1 - x0) / 2;
      const want = view.fill ?? 0.55, maxW = view.maxWidth ?? 0.8;
      const k = Math.max(fillH / want, fillW / maxW);
      dist *= k;
      shift = [(x0 + x1) / 2, (y0 + y1) / 2 - (view.centreY ?? -0.04)];
    }
  }
  return { shift, dist };
}

/* ----------------------------------------------------------------- render */
/**
 * Render one plate.
 * view: { azimuth, elevation, fill | height, target?, fov?, rotation (deg), fitRotations? (rad[]), centreY? }
 * opts: { width, height, samples, reuseB?, keyAz?, keyEl? (light sweep) }
 */
async function render(view, opts) {
  const w = opts.width, h = opts.height;
  renderer.setSize(w, h, false);
  const T = ensureTargets(w, h);
  pivot.rotation.y = (view.rotation ?? 0) * deg;
  pivot.updateMatrixWorld(true);
  const { shift } = placeCamera(view, w, h);
  const R = piece.radius;
  const centre = piece.box.getCenter(new THREE.Vector3());
  const keyAz = opts.keyAz ?? rig.keyAz, keyEl = opts.keyEl ?? rig.keyEl;
  const keyDir = dirFrom(keyAz, keyEl);
  const up = rig.flat ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
  const N = opts.samples;
  const doB = !opts.reuseB;
  clearRT(T.A); clearRT(T.M);
  if (doB) clearRT(T.B);
  const nM = Math.min(N, 48);
  // Basis around the key direction for the softbox disc.
  const kx = new THREE.Vector3().crossVectors(keyDir, new THREE.Vector3(0, 1, 0.001)).normalize();
  const ky = new THREE.Vector3().crossVectors(kx, keyDir).normalize();
  const t0 = performance.now();
  for (let i = 0; i < N; i++) {
    const s = i + 1;
    const jx = halton(s, 2) - 0.5, jy = halton(s, 3) - 0.5;
    const sx = (shift[0] * w) / 2, sy = (-shift[1] * h) / 2;
    camera.setViewOffset(w, h, sx + jx, sy + jy, w, h);
    camera.updateProjectionMatrix();
    // Key: sample a disc of angular radius keySpread around the key direction.
    const a = halton(s, 5) * Math.PI * 2, rr = Math.sqrt(halton(s, 7)) * Math.tan(rig.keySpread * deg);
    const kd = keyDir.clone().addScaledVector(kx, Math.cos(a) * rr).addScaledVector(ky, Math.sin(a) * rr).normalize();
    key.position.copy(centre).addScaledVector(kd, R * 5);
    key.target.position.copy(centre);
    key.intensity = rig.keyIntensity;
    key.color.setRGB(1.0, 0.975, 0.94);
    // Sky: cosine-weighted hemisphere about `up`, above 12° elevation.
    const u1 = halton(s, 11), u2 = halton(s, 13);
    const ct = Math.sqrt(1 - u1 * 0.96);
    const st = Math.sqrt(1 - ct * ct), ph = u2 * Math.PI * 2;
    let sd;
    if (rig.flat) sd = new THREE.Vector3(st * Math.cos(ph), st * Math.sin(ph), ct);
    else sd = new THREE.Vector3(st * Math.cos(ph), ct, st * Math.sin(ph));
    sky.position.copy(centre).addScaledVector(sd, R * 5);
    sky.target.position.copy(centre);
    sky.intensity = rig.skyIntensity;
    sky.color.setRGB(0.97, 0.98, 1.0);
    key.target.updateMatrixWorld(); sky.target.updateMatrixWorld();

    // A: piece + ground
    ground.visible = true; piece.root.visible = true;
    renderer.shadowMap.needsUpdate = true;
    renderer.setRenderTarget(T.S); renderer.setClearColor(0x000000, 0); renderer.clear();
    renderer.render(scene, camera);
    accumulate(T.S, T.A);
    // B: ground alone (unoccluded reference for the shadow catcher)
    if (doB) {
      piece.root.visible = false;
      renderer.shadowMap.needsUpdate = true;
      renderer.setRenderTarget(T.S); renderer.clear();
      renderer.render(scene, camera);
      accumulate(T.S, T.B);
      piece.root.visible = true;
    }
    // M: coverage mask
    if (i < nM) {
      ground.visible = false;
      scene.overrideMaterial = white;
      renderer.setRenderTarget(T.S); renderer.clear();
      renderer.render(scene, camera);
      scene.overrideMaterial = null;
      ground.visible = true;
      accumulate(T.S, T.M);
    }
    if (i % 8 === 7) await new Promise((r) => setTimeout(r, 0));
  }
  if (doB) T.nB = N;
  // Exposure calibration: unshadowed --paper ground reads at exposureBias × its albedo.
  const px = new Float32Array(4 * 16);
  const bx = rig.flat ? Math.floor(w * 0.06) : Math.floor(w / 2) - 2, by = rig.flat ? Math.floor(h * 0.94) : 2;
  renderer.readRenderTargetPixels(T.B, bx, by, 4, 4, px);
  let lum = 0;
  for (let k = 0; k < 16; k++) lum += 0.2126 * px[k * 4] + 0.7152 * px[k * 4 + 1] + 0.0722 * px[k * 4 + 2];
  lum = lum / 16 / (T.nB || N);
  const paperLum = 0.2126 * PAPER.r + 0.7152 * PAPER.g + 0.0722 * PAPER.b;
  const exposure = lum > 1e-4 ? (rig.exposureBias * paperLum) / lum : 1;

  quad.material = compMat;
  Object.assign(compMat.uniforms, {});
  compMat.uniforms.accA.value = T.A.texture; compMat.uniforms.accB.value = T.B.texture; compMat.uniforms.accM.value = T.M.texture;
  compMat.uniforms.nA.value = N; compMat.uniforms.nB.value = T.nB || N; compMat.uniforms.nM.value = nM;
  compMat.uniforms.exposure.value = exposure;
  compMat.uniforms.seed.value = Math.random() * 10;
  renderer.setRenderTarget(null);
  renderer.render(quadScene, quadCam);
  const url = canvas.toDataURL("image/png");
  return { png: url, ms: Math.round(performance.now() - t0), exposure };
}

window.studio = { load, render };
window.studioReady = true;
