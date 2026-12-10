"use client";

/**
 * The 3D layer of the Viewing Room: renderer, guided camera rig, pieces at their anchors, the lamp
 * brought to each piece. Nothing moves unless the visitor acts (§3.28), apart from the once-per-browser
 * 12° invitation turn. No free roam, no text in the scene, exposure fixed at 0.9 with neutral tone
 * mapping and no post-processing (§5B.8).
 *
 * Framing (§5B.8, §5A.3.1a): every stop is generated from its anchor's seat (eye height, gaze, the
 * curator's azimuth) and the piece's bounds. The camera sits where a seated visitor would; the lens is
 * chosen so the piece fills about half the free frame height without wide-angle distortion, and it
 * refits whenever the free rectangle changes (a panel opening, a phone turning).
 */
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, useGLTF, useProgress, useTexture } from "@react-three/drei";
import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { asset } from "@/lib/asset";
import { roomLite, roomSafe } from "./room-capability";
import { HaveliAlcove } from "./haveli-alcove";
import type { RoomStop } from "./hang";

export interface ViewState {
  /** 0 = establishing view, 1..n = piece stops, n+1 = closing view. */
  stop: number;
  /** Piece yaw in radians, per stop. */
  turn: number;
  /** Camera pitch offset (radians, within ±8°). */
  pitch: number;
  /** Zoom 0.6–1.0 (1 = framed). */
  zoom: number;
  /** Glance at the establishing view (radians, ±8°). */
  glance: number;
  daylight: boolean;
}

const DEG = Math.PI / 180;
/** Flat works never turn: a drag rakes the light across them, ±25° (§5B.8). */
export const RAKE_LIMIT = 25 * DEG;

interface Shot {
  pos: THREE.Vector3;
  look: THREE.Vector3;
  fov: number;
}

/** The establishing view: seated, through the opening, 30 mm-equivalent on landscape (§5A.3.1a). */
function establishing(aspect: number, closing: boolean): Shot {
  const portrait = aspect < 1;
  const z = portrait ? 3.3 : closing ? 5.4 : 4.9;
  const pos = new THREE.Vector3(portrait ? -0.15 : 0, 1.15, z);
  const look = new THREE.Vector3(portrait ? -0.1 : 0, portrait ? 1.0 : 1.18, -2);
  // keep a fixed horizontal field where possible; never wider than 62° vertical
  const hfov = (portrait ? 64 : 80) * DEG;
  const fov = Math.min(62, Math.max(34, (2 * Math.atan(Math.tan(hfov / 2) / aspect)) / DEG));
  return { pos, look, fov };
}

/** A piece stop: the anchor's seat, the piece's bounds and the free frame's aspect. */
export function framing(stop: RoomStop, aspect: number): Shot {
  const a = stop.anchor;
  const [x, y, z] = a.position;
  const h = stop.heightM;
  const wall = a.kind === "wall";
  const portrait = aspect < 1;
  // on a tall, narrow frame the piece sits nearer the centre and fills a little less
  const lift = stop.flat ? 0.5 : portrait ? Math.max(0.36, a.view.lift ?? 0.42) : (a.view.lift ?? 0.42);
  const look = new THREE.Vector3(x, wall ? y : y + h * lift, z);
  const az = a.view.azimuthDeg * DEG;
  const rise = Math.max(0.05, a.view.eye - look.y);
  const horiz = wall
    ? 2.3
    : THREE.MathUtils.clamp(rise / Math.tan(Math.max(2, a.view.downDeg) * DEG), 1.3, 3.1);
  const pos = new THREE.Vector3(
    x + Math.sin(az) * horiz,
    wall ? a.view.eye : a.view.eye,
    z + Math.cos(az) * horiz,
  );
  const dist = pos.distanceTo(look);
  // lens: the piece fills `fill` of the frame height, and its turning width fits in 55% of the width
  const tall = h * 1.04;
  const wide = stop.flat || stop.standee ? stop.widthM : Math.max(stop.widthM, stop.depthM) * 1.08;
  const fill = a.view.fill * (portrait ? 0.86 : 1);
  const vfovH = 2 * Math.atan(tall / fill / 2 / dist);
  const hfovW = 2 * Math.atan(wide / 0.55 / 2 / dist);
  const vfovW = 2 * Math.atan(Math.tan(hfovW / 2) / aspect);
  const fov = THREE.MathUtils.clamp(Math.max(vfovH, vfovW) / DEG, 7, 40);
  return { pos, look, fov };
}

/* ---------- a piece ---------- */

/** The model scaled to the piece's true height, standing at the origin (centred in x and z), and its size. */
function useNormalised(object: THREE.Object3D, heightM: number) {
  return useMemo(() => {
    const clone = object.clone(true);
    clone.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = !roomLite();
        m.receiveShadow = !roomLite();
      }
    });
    const box = new THREE.Box3().setFromObject(clone);
    const size = box.getSize(new THREE.Vector3());
    const s = size.y > 0 ? heightM / size.y : 1;
    clone.scale.setScalar(s);
    const b2 = new THREE.Box3().setFromObject(clone);
    const c = b2.getCenter(new THREE.Vector3());
    clone.position.set(-c.x, -b2.min.y, -c.z);
    return { obj: clone, size: b2.getSize(new THREE.Vector3()) };
  }, [object, heightM]);
}

/** The room rendition (stop.roomGlb: light, about 25k triangles), resolved on the server by the hang. */
function GltfPiece({ url, heightM }: { url: string; heightM: number }) {
  const gltf = useGLTF(asset(url));
  const { obj } = useNormalised(gltf.scene, heightM);
  return <primitive object={obj} />;
}

/**
 * A relief tile's model on a wall: its back against the plaster, its face (+z) to the room. On a wall
 * anchor the anchor is the tile's centre; in a niche it hangs on the niche's back wall, like WallTile.
 */
function GltfWallTile({ stop, url }: { stop: RoomStop; url: string }) {
  const gltf = useGLTF(asset(url));
  const { obj, size } = useNormalised(gltf.scene, stop.heightM);
  const inNiche = stop.anchor.kind !== "wall";
  return (
    <group
      rotation={[0, stop.anchor.facing ?? 0, 0]}
      position={inNiche ? [0, NICHE_HANG_ABOVE_SILL, NICHE_BACK_FROM_SILL] : [0, -size.y / 2, 0]}
    >
      <group position-z={size.z / 2 + 0.002}>
        <primitive object={obj} />
      </group>
    </group>
  );
}

/** Representative stand-in where no model has been made yet: a turned form in the piece's material. */
function StandInPiece({ stop }: { stop: RoomStop }) {
  const mats = stop.materials.join(" ").toLowerCase();
  const metal = /brass|bronze|copper|silver|metal|dhokra/.test(mats);
  const wood = /wood|teak|sheesham|rosewood/.test(mats);
  const colour = metal ? "#b8893a" : wood ? "#7b4a2a" : /stone|marble/.test(mats) ? "#d9ccb4" : "#a65a3a";
  const h = stop.heightM;
  const w = Math.min(stop.widthM, h * 1.4) / 2;
  const profile = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const r =
        w *
        (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 0.8) *
        (t > 0.86 ? 0.62 + (t - 0.86) * 1.6 : 1);
      pts.push(new THREE.Vector2(Math.max(0.004, r), t * h));
    }
    return pts;
  }, [h, w]);
  return (
    <mesh castShadow receiveShadow>
      <latheGeometry args={[profile, 48]} />
      <meshStandardMaterial
        color={colour}
        metalness={metal ? 0.85 : 0}
        roughness={metal ? 0.33 : 0.6}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

/**
 * Where the work sits inside its demonstration photograph (800 × 1000 px), so only the work itself is
 * mapped onto the panel or cloth. Unknown works fall back to a centred crop at the work's proportions.
 */
const FLAT_CROPS: Record<string, [number, number, number, number]> = {
  "kalamkari-wall-hanging": [182, 166, 624, 838],
  "pattachitra-panel": [82, 256, 720, 738],
};

function useWorkTexture(stop: RoomStop) {
  // a photographed work's cut-out is already the work alone, edge to edge
  const tex = useTexture(asset(stop.cutout ?? stop.image));
  return useMemo(() => {
    const t = tex.clone();
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    if (stop.cutout) {
      t.needsUpdate = true;
      return t;
    }
    const crop = FLAT_CROPS[stop.slug];
    const [x0, y0, x1, y1] =
      crop ??
      (() => {
        const ar = stop.widthM / stop.heightM;
        const w = ar > 0.8 ? 640 : 640 * ar * 1.25;
        const hh = w / ar;
        return [400 - w / 2, 500 - hh / 2, 400 + w / 2, 500 + hh / 2] as [number, number, number, number];
      })();
    t.repeat.set((x1 - x0) / 800, (y1 - y0) / 1000);
    t.offset.set(x0 / 800, 1 - y1 / 1000);
    t.needsUpdate = true;
    return t;
  }, [tex, stop.slug, stop.widthM, stop.heightM, stop.cutout]);
}

/** A cloth hanging from a teak rod with brass finials; soft vertical folds (never moving). */
function Hanging({ stop }: { stop: RoomStop }) {
  const map = useWorkTexture(stop);
  const w = stop.widthM;
  const h = stop.heightM;
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(w, h, 40, 30);
    const p = g.attributes["position"] as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const fromTop = (h / 2 - y) / h;
      const folds =
        Math.sin((x / w) * Math.PI * 7 + 0.6) * 0.006 * (0.3 + fromTop) +
        Math.sin((x / w) * Math.PI * 2.3) * 0.004;
      p.setZ(i, folds + 0.012);
    }
    g.computeVertexNormals();
    return g;
  }, [w, h]);
  return (
    <group rotation={[0, stop.anchor.facing ?? -Math.PI / 2, 0]}>
      <mesh geometry={geo} castShadow receiveShadow>
        <meshStandardMaterial map={map} roughness={0.92} side={THREE.DoubleSide} />
      </mesh>
      {/* the teak rod and its finials */}
      <mesh position={[0, h / 2 + 0.015, 0.02]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.012, 0.012, w + 0.12, 16]} />
        <meshPhysicalMaterial color="#5a3018" roughness={0.45} clearcoat={0.4} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (w / 2 + 0.07), h / 2 + 0.015, 0.02]} castShadow>
          <sphereGeometry args={[0.02, 16, 12]} />
          <meshStandardMaterial color="#b8893e" metalness={0.9} roughness={0.32} />
        </mesh>
      ))}
    </group>
  );
}

/** A painted panel on a low teak stand, leaning back a little so the seated eye meets it square. */
function StandingPanel({ stop }: { stop: RoomStop }) {
  const map = useWorkTexture(stop);
  const w = stop.widthM;
  const h = stop.heightM;
  const lean = 0.2;
  return (
    <group>
      <group position={[0, 0.03, 0.02]} rotation={[-lean, 0, 0]}>
        <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[w, h, 0.012]} />
          <meshStandardMaterial color="#2a1a12" roughness={0.8} />
        </mesh>
        <mesh position={[0, h / 2, 0.0065]} receiveShadow>
          <planeGeometry args={[w, h]} />
          <meshStandardMaterial map={map} roughness={0.85} />
        </mesh>
      </group>
      {/* the stand: a lipped ledge and a back strut */}
      <mesh position={[0, 0.015, 0.03]} castShadow receiveShadow>
        <boxGeometry args={[w * 0.92, 0.03, 0.06]} />
        <meshPhysicalMaterial color="#6b3a1c" roughness={0.5} clearcoat={0.35} />
      </mesh>
      <mesh position={[0, 0.045, 0.06]} castShadow>
        <boxGeometry args={[w * 0.92, 0.03, 0.012]} />
        <meshPhysicalMaterial color="#6b3a1c" roughness={0.5} clearcoat={0.35} />
      </mesh>
      <mesh position={[0, h * 0.32, -h * 0.17]} rotation={[0.42, 0, 0]} castShadow>
        <boxGeometry args={[0.03, h * 0.7, 0.014]} />
        <meshPhysicalMaterial color="#6b3a1c" roughness={0.5} clearcoat={0.35} />
      </mesh>
    </group>
  );
}

/* ---------- photographed pieces: cut-out standees (CHANGES_DEC10 §6) ---------- */

/** How far a standee turns towards the visitor from its resting face (it is a photograph, never seen edge-on). */
const STANDEE_LIMIT = 32 * DEG;
/** The transparent margin scripts/products/prepare.mjs leaves round each cut-out, at most, in pixels. */
const CUTOUT_MARGIN_PX = 8;

function useCutout(url: string) {
  const tex = useTexture(asset(url));
  return useMemo(() => {
    const t = tex.clone();
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    t.needsUpdate = true;
    const img = t.image as { width?: number; height?: number } | undefined;
    return {
      map: t,
      aspect: (img?.width ?? 1) / Math.max(1, img?.height ?? 1),
      heightPx: img?.height ?? 1000,
    };
  }, [tex]);
}

let contactTexture: THREE.CanvasTexture | null = null;
/** A soft oval of shade where the standee meets its surface (drawn once, shared). */
function contactShadow(): THREE.CanvasTexture {
  if (contactTexture) return contactTexture;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 64;
  const g = c.getContext("2d");
  if (g) {
    const grad = g.createRadialGradient(64, 32, 2, 64, 32, 62);
    grad.addColorStop(0, "rgba(20,10,6,0.75)");
    grad.addColorStop(0.55, "rgba(20,10,6,0.32)");
    grad.addColorStop(1, "rgba(20,10,6,0)");
    g.setTransform(1, 0, 0, 0.5, 0, 16);
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  }
  contactTexture = new THREE.CanvasTexture(c);
  return contactTexture;
}

/**
 * A cut-out standee: the photograph of the piece on an upright plane at the piece's true height, its
 * background removed (alpha test, so it sorts and shadows like a solid), standing on its anchor. It turns
 * towards the visitor, within ±32°, so it is never seen edge-on, and it takes the room's lamp and shadow.
 */
function Standee({ stop, url }: { stop: RoomStop; url: string }) {
  const { map, aspect, heightPx } = useCutout(url);
  const camera = useThree((s) => s.camera);
  const ref = useRef<THREE.Group>(null);
  // the plane carries the cut-out's transparent margin, so it is a touch taller than the piece
  const h = stop.heightM * (heightPx / Math.max(1, heightPx - 2 * CUTOUT_MARGIN_PX));
  const w = h * aspect;
  const lift = (h - stop.heightM) / 2;
  const rest = stop.anchor.facing ?? 0;
  const [ax, , az] = stop.anchor.position;

  const mats = useMemo(() => {
    const face = new THREE.MeshStandardMaterial({
      map,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.82,
      metalness: 0,
      // a photograph carries its own light: a little of it glows through so the shade side never goes black
      emissive: new THREE.Color("#ffffff"),
      emissiveMap: map,
      emissiveIntensity: 0.14,
    });
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.45 });
    const shade = new THREE.MeshBasicMaterial({
      map: contactShadow(),
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
      toneMapped: false,
    });
    return { face, depth, shade };
  }, [map]);
  useEffect(
    () => () => {
      mats.face.dispose();
      mats.depth.dispose();
      mats.shade.dispose();
      map.dispose();
    },
    [mats, map],
  );

  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    let d = Math.atan2(camera.position.x - ax, camera.position.z - az) - rest;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    const want = rest + THREE.MathUtils.clamp(d, -STANDEE_LIMIT, STANDEE_LIMIT);
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, want, 6, dt);
  });

  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0.01]} material={mats.shade} renderOrder={1}>
        <planeGeometry args={[w * 0.95, Math.min(0.22, w * 0.45)]} />
      </mesh>
      <group ref={ref} rotation={[0, rest, 0]}>
        <mesh
          position={[0, h / 2 - lift, 0]}
          material={mats.face}
          customDepthMaterial={mats.depth}
          castShadow={!roomLite()}
        >
          <planeGeometry args={[w, h]} />
        </mesh>
      </group>
    </>
  );
}

/** Inside a niche a tile hangs on the recess's back wall, a little above the sill (haveli-alcove NICHE). */
const NICHE_BACK_FROM_SILL = -0.218;
const NICHE_HANG_ABOVE_SILL = 0.06;

/**
 * A relief tile on a wall: its photograph on a shallow fired-clay slab, a finger's breadth proud of the
 * plaster. On a wall anchor the anchor is the tile's centre; in a niche it hangs on the niche's back wall.
 */
function WallTile({ stop }: { stop: RoomStop }) {
  const map = useWorkTexture(stop);
  const w = stop.widthM;
  const h = stop.heightM;
  const t = Math.min(0.03, Math.max(0.012, stop.depthM));
  const inNiche = stop.anchor.kind !== "wall";
  return (
    <group
      rotation={[0, stop.anchor.facing ?? 0, 0]}
      position={inNiche ? [0, NICHE_HANG_ABOVE_SILL + h / 2, NICHE_BACK_FROM_SILL] : [0, 0, 0]}
    >
      <mesh position={[0, 0, t / 2]} castShadow receiveShadow>
        <boxGeometry args={[w * 0.985, h * 0.985, t]} />
        <meshStandardMaterial color="#a95f40" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0, t + 0.0015]} receiveShadow>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial map={map} roughness={0.88} alphaTest={0.4} />
      </mesh>
    </group>
  );
}

class PieceBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** The photograph of a piece, as the room shows it when there is no model (or the model cannot load). */
function photoBody(stop: RoomStop): ReactNode {
  if (stop.flat && stop.cutout && (stop.anchor.kind === "wall" || stop.anchor.key.startsWith("niche")))
    return <WallTile stop={stop} />;
  if (stop.flat) return stop.anchor.kind === "wall" ? <Hanging stop={stop} /> : <StandingPanel stop={stop} />;
  if (stop.cutout) return <Standee stop={stop} url={stop.cutout} />;
  return null;
}

function Piece({ stop, yaw, onSelect }: { stop: RoomStop; yaw: number; onSelect: (i: number) => void }) {
  const ref = useRef<THREE.Group>(null);
  // An impression (built from one photograph, relief-like) rests facing its seat, so the stop and the
  // establishing view both meet it front-on; it turns only a little either side of that.
  const rest = stop.impression && !stop.flat ? stop.anchor.view.azimuthDeg * DEG : 0;
  const turns = !stop.flat && (!stop.standee || !!stop.roomGlb);
  useFrame((_, dt) => {
    if (!ref.current || !turns) return;
    ref.current.rotation.y = THREE.MathUtils.damp(ref.current.rotation.y, rest + yaw, 9, dt);
  });
  const stand = <StandInPiece stop={stop} />;
  const photo = photoBody(stop);
  // if a model cannot load, the room falls back to the photograph, and failing that to the stand-in
  const fallback = photo ? <PieceBoundary fallback={stand}>{photo}</PieceBoundary> : stand;
  let body: ReactNode;
  if (stop.roomGlb)
    body = (
      <PieceBoundary fallback={fallback}>
        {stop.flat ? (
          <GltfWallTile stop={stop} url={stop.roomGlb} />
        ) : (
          <GltfPiece url={stop.roomGlb} heightM={stop.heightM} />
        )}
      </PieceBoundary>
    );
  else body = fallback;
  return (
    <group
      position={stop.anchor.position}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(stop.index);
      }}
    >
      <group ref={ref} rotation-y={turns ? rest : 0}>
        {body}
      </group>
    </group>
  );
}

/* ---------- the lamp brought to the piece (§5B.8 "Light: bringing the lamp") ---------- */

const LAMP_WARM = new THREE.Color("#ffcf9e"); // about 4200 K
const LAMP_DAY = new THREE.Color("#fff6ec"); // the daylight probe, near-neutral

function PieceLamp({
  stop,
  rake,
  daylight,
  calm,
}: {
  stop: RoomStop | undefined;
  rake: number;
  daylight: boolean;
  calm: boolean;
}) {
  const light = useRef<THREE.SpotLight>(null);
  const fill = useRef<THREE.PointLight>(null);
  const aim = useMemo(() => new THREE.Object3D(), []);
  const { scene } = useThree();
  useEffect(() => {
    scene.add(aim);
    return () => {
      scene.remove(aim);
    };
  }, [scene, aim]);

  const target = useMemo(() => {
    if (!stop) return null;
    const [x, y, z] = stop.anchor.position;
    const wall = stop.anchor.kind === "wall";
    const t = new THREE.Vector3(x, wall ? y : y + stop.heightM * 0.5, z);
    // the lamp sits above and in front of the piece, on the visitor's right; flat works rake
    let off: THREE.Vector3;
    // on a wall the lamp stands out in the room, to the visitor's right, turned with the wall
    if (wall)
      off = new THREE.Vector3(0.55, 0.9, 1.5).applyAxisAngle(
        new THREE.Vector3(0, 1, 0),
        stop.anchor.facing ?? -Math.PI / 2,
      );
    else if (stop.anchor.kind === "raised") off = new THREE.Vector3(0.45, 1.1, 1.3);
    else off = new THREE.Vector3(0.55, 1.45, 0.95);
    if (stop.flat || stop.standee) {
      const limit = Math.max(-RAKE_LIMIT, Math.min(RAKE_LIMIT, rake));
      off.applyAxisAngle(
        wall ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 1, 0),
        wall ? limit : -limit,
      );
    }
    return { t, pos: t.clone().add(off) };
  }, [stop, rake]);

  const first = useRef(true);
  useFrame((_, dt) => {
    const l = light.current;
    const f = fill.current;
    if (!l || !f) return;
    l.target = aim;
    const k = calm ? 60 : 5;
    const scale = stop?.anchor.key.startsWith("niche") ? 0.5 : 1;
    const want = target ? (daylight ? 13 : 9) * scale : 0;
    l.intensity = THREE.MathUtils.damp(l.intensity, want, k, dt);
    f.intensity = THREE.MathUtils.damp(f.intensity, target ? (daylight ? 0.9 : 0.35) : 0, k, dt);
    const col = daylight ? LAMP_DAY : LAMP_WARM;
    l.color.lerp(col, Math.min(1, dt * k));
    f.color.lerp(col, Math.min(1, dt * k));
    if (target) {
      if (first.current || calm) {
        aim.position.copy(target.t);
        l.position.copy(target.pos);
        first.current = false;
      }
      aim.position.lerp(target.t, Math.min(1, dt * 4));
      l.position.lerp(target.pos, Math.min(1, dt * 4));
      // a soft fill from the visitor's side, so the shadow side never goes black
      f.position.set(
        aim.position.x - (target.pos.x - aim.position.x) * 0.8,
        aim.position.y + 0.25,
        aim.position.z + 0.9,
      );
    }
  });
  return (
    <>
      <spotLight
        ref={light}
        color={LAMP_WARM}
        angle={0.32}
        penumbra={0.9}
        distance={5}
        decay={2}
        intensity={0}
        castShadow={!roomLite()}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.01}
        shadow-radius={6}
      />
      <pointLight ref={fill} color={LAMP_WARM} intensity={0} distance={2.4} decay={2} />
    </>
  );
}

/* ---------- camera ---------- */

function CameraRig({
  stops,
  view,
  calm,
  onArrive,
}: {
  stops: RoomStop[];
  view: ViewState;
  calm: boolean;
  onArrive: () => void;
}) {
  const look = useRef(new THREE.Vector3());
  const fovRef = useRef(40);
  const first = useRef(true);
  const arrived = useRef(true);
  const lastStop = useRef(view.stop);
  const size = useThree((s) => s.size);

  useFrame(({ camera }, dt) => {
    const cam = camera as THREE.PerspectiveCamera;
    const n = stops.length;
    const aspect = size.width / Math.max(1, size.height);
    const current = view.stop >= 1 && view.stop <= n ? stops[view.stop - 1] : undefined;
    const shot = current ? framing(current, aspect) : establishing(aspect, view.stop > n);

    // pitch (±8°) orbits about the piece; glance (±8°) pans the establishing view
    const offset = shot.pos.clone().sub(shot.look);
    const sph = new THREE.Spherical().setFromVector3(offset);
    if (current) sph.phi = THREE.MathUtils.clamp(sph.phi - view.pitch, 0.5, Math.PI / 2 + 0.06);
    const posT = shot.look.clone().add(new THREE.Vector3().setFromSpherical(sph));
    posT.y = THREE.MathUtils.clamp(posT.y, 0.95, 2.1);
    const lookT = shot.look.clone();
    if (!current)
      lookT
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), 0)
        .add(new THREE.Vector3(Math.tan(view.glance) * (posT.z - lookT.z), 0, 0));
    const fovT = shot.fov * (current ? view.zoom : 1);

    if (lastStop.current !== view.stop) {
      arrived.current = false;
      const jump = Math.abs(lastStop.current - view.stop) >= 3;
      if (calm || jump) {
        cam.position.copy(posT);
        look.current.copy(lookT);
        fovRef.current = fovT;
      }
      lastStop.current = view.stop;
    }
    if (first.current) {
      cam.position.copy(posT);
      look.current.copy(lookT);
      fovRef.current = fovT;
      first.current = false;
    }
    // critically damped approach; commands retarget, never queue
    const k = calm ? 40 : 2.4;
    cam.position.x = THREE.MathUtils.damp(cam.position.x, posT.x, k, dt);
    cam.position.y = THREE.MathUtils.damp(cam.position.y, posT.y, k, dt);
    cam.position.z = THREE.MathUtils.damp(cam.position.z, posT.z, k, dt);
    look.current.x = THREE.MathUtils.damp(look.current.x, lookT.x, k * 1.15, dt);
    look.current.y = THREE.MathUtils.damp(look.current.y, lookT.y, k * 1.15, dt);
    look.current.z = THREE.MathUtils.damp(look.current.z, lookT.z, k * 1.15, dt);
    fovRef.current = THREE.MathUtils.damp(fovRef.current, fovT, k * 0.9, dt);
    if (Math.abs(cam.fov - fovRef.current) > 1e-4) {
      cam.fov = fovRef.current;
      cam.updateProjectionMatrix();
    }
    cam.lookAt(look.current);
    if (!arrived.current && cam.position.distanceTo(posT) < 0.02) {
      arrived.current = true;
      onArrive();
    }
  });
  return null;
}

/* ---------- loading telemetry and readiness ---------- */

function ProgressReporter({
  onProgress,
}: {
  onProgress: (p: { active: boolean; progress: number }) => void;
}) {
  // The loaders report while the pieces are rendering (useGLTF / useTexture start loads during render), so
  // read the progress store outside React and pass it on after the render, never during it.
  useEffect(() => {
    let timer = 0;
    let last = "";
    const send = () => {
      timer = 0;
      const { active, progress } = useProgress.getState();
      const key = `${active}:${Math.round(progress)}`;
      if (key === last) return;
      last = key;
      onProgress({ active, progress });
    };
    const schedule = () => {
      if (!timer) timer = window.setTimeout(send, 0);
    };
    schedule();
    const unsubscribe = useProgress.subscribe(schedule);
    return () => {
      unsubscribe();
      if (timer) window.clearTimeout(timer);
    };
  }, [onProgress]);
  return null;
}

/** Fires once the whole room (every model and texture) has mounted and drawn two frames. */
function Ready({ onReady }: { onReady: () => void }) {
  const frames = useRef(0);
  const done = useRef(false);
  // The room renders on demand, so ask for frames until the readiness check has seen its three.
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      if (done.current) return;
      invalidate();
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [invalidate]);
  useFrame(() => {
    if (done.current) return;
    frames.current += 1;
    if (frames.current > 2) {
      done.current = true;
      onReady();
    }
  });
  return null;
}

/** Reflections for the metal pieces: a warm room of soft light panels, rendered once (no HDR download). */
function RoomReflections() {
  return (
    <Environment resolution={128} frames={1} environmentIntensity={0.55}>
      <color attach="background" args={["#2a1710"]} />
      <Lightformer
        form="rect"
        intensity={2.2}
        color="#ffd6a3"
        position={[-5, 1.8, 0.5]}
        rotation-y={Math.PI / 2}
        scale={[1.2, 1.6, 1]}
      />
      <Lightformer form="rect" intensity={0.9} color="#f2dcc0" position={[0, 2.2, -5]} scale={[6, 2.4, 1]} />
      <Lightformer
        form="rect"
        intensity={0.6}
        color="#ffcf9e"
        position={[0, 5, 0]}
        rotation-x={Math.PI / 2}
        scale={[4, 4, 1]}
      />
      <Lightformer
        form="rect"
        intensity={1.1}
        color="#fff1dd"
        position={[0, 1.5, 6]}
        rotation-y={Math.PI}
        scale={[4.4, 2.6, 1]}
      />
      <Lightformer form="ring" intensity={3} color="#ffb070" position={[-3, 1.1, 1]} scale={0.3} />
    </Environment>
  );
}

/* ---------- safe mode ---------- */

/**
 * Safe mode swaps every physically based material for a plain Lambert one (same colour and texture) and hides
 * custom shader effects, so the room uses only the simplest shaders every graphics driver handles.
 */
function SafeMaterials() {
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  useFrame(() => {
    let changed = false;
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || mesh.userData["safe"]) return;
      mesh.userData["safe"] = true;
      const swap = (m: THREE.Material): THREE.Material => {
        if (m instanceof THREE.ShaderMaterial) {
          mesh.visible = false;
          return m;
        }
        if (m instanceof THREE.MeshStandardMaterial) {
          const l = new THREE.MeshLambertMaterial({
            color: m.color,
            map: m.map,
            emissive: m.emissive,
            emissiveMap: m.emissiveMap,
            emissiveIntensity: m.emissiveIntensity,
            transparent: m.transparent,
            opacity: m.opacity,
            side: m.side,
            alphaTest: m.alphaTest,
          });
          m.dispose();
          return l;
        }
        return m;
      };
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      changed = true;
    });
    if (changed) invalidate();
  });
  return null;
}

/* ---------- render on demand ---------- */

/**
 * The room draws only while something moves (§5A: render on demand). Any change of stop, turn, zoom or light
 * keeps frames coming for long enough to finish its tween; otherwise the GPU rests. Constant 60 fps drawing
 * is what pushed modest laptops (and software-rendered Chrome) into GPU resets.
 */
function RenderOnDemand({ view, turns, ms = 2200 }: { view: ViewState; turns: number[]; ms?: number }) {
  const invalidate = useThree((s) => s.invalidate);
  const turnsKey = turns.join(",");
  useEffect(() => {
    let raf = 0;
    const until = performance.now() + ms;
    const tick = () => {
      invalidate();
      if (performance.now() < until) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [invalidate, ms, view.stop, view.turn, view.pitch, view.zoom, view.glance, view.daylight, turnsKey]);
  return null;
}

/* ---------- canvas ---------- */

export interface RoomSceneProps {
  stops: RoomStop[];
  view: ViewState;
  turns: number[];
  calm: boolean;
  label: string;
  onSelect: (i: number) => void;
  onArrive: () => void;
  onProgress: (p: { active: boolean; progress: number }) => void;
  onContextLost: () => void;
  onReady: () => void;
}

export default function RoomScene({
  stops,
  view,
  turns,
  calm,
  label,
  onSelect,
  onArrive,
  onProgress,
  onContextLost,
  onReady,
}: RoomSceneProps) {
  const occupied = useMemo(() => new Set(stops.map((s) => s.anchor.key)), [stops]);
  // Laptop and phone graphics, and any device that has already reset once, get the lite room.
  const safe = roomSafe();
  const lite = safe || roomLite();
  const current = view.stop >= 1 && view.stop <= stops.length ? stops[view.stop - 1] : undefined;
  const rake = current ? (turns[view.stop - 1] ?? 0) : 0;

  return (
    <Canvas
      frameloop="demand"
      role="img"
      aria-label={label}
      shadows={!lite}
      dpr={lite ? 1 : [1, 1.5]}
      camera={{ fov: 45, near: 0.05, far: 40, position: [0, 1.15, 5.7] }}
      gl={{
        antialias: !lite,
        powerPreference: lite ? "default" : "high-performance",
        ...(safe ? { precision: "mediump" as const, failIfMajorPerformanceCaveat: false } : {}),
      }}
      onCreated={({ gl }) => {
        gl.toneMapping = safe ? THREE.LinearToneMapping : THREE.NeutralToneMapping;
        gl.toneMappingExposure = 0.9;
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.shadowMap.type = THREE.PCFSoftShadowMap;
        gl.domElement.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          onContextLost();
        });
      }}
      style={{ touchAction: "none" }}
    >
      <color attach="background" args={["#140a08"]} />
      <fog attach="fog" args={["#1a0d09", 9, 22]} />
      <ProgressReporter onProgress={onProgress} />
      <RenderOnDemand view={view} turns={turns} />
      <CameraRig stops={stops} view={view} calm={calm} onArrive={onArrive} />
      <Suspense fallback={null}>
        {safe ? null : <RoomReflections />}
        {safe ? <SafeMaterials /> : null}
        <HaveliAlcove daylight={view.daylight} calm={calm} occupied={occupied} />
        {stops.map((s, i) => (
          <Piece key={s.slug} stop={s} yaw={turns[i] ?? 0} onSelect={onSelect} />
        ))}
        <PieceLamp stop={current} rake={rake} daylight={view.daylight} calm={calm} />
        <Ready onReady={onReady} />
      </Suspense>
    </Canvas>
  );
}
