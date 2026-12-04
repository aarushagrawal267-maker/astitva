"use client";

/**
 * The 3D layer of the Viewing Room: renderer, guided camera rig, pieces at their anchors.
 * Nothing moves unless the visitor acts (§3.28), apart from the once-per-browser 12° invitation turn.
 * No free roam, no text in the scene, exposure fixed at 0.9 with neutral tone mapping (§5B.8).
 */
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useGLTF, useProgress } from "@react-three/drei";
import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { asset } from "@/lib/asset";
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

const ESTABLISH = { pos: new THREE.Vector3(0, 1.15, 3.6), look: new THREE.Vector3(0, 1.0, -1.2) };
const CLOSING = { pos: new THREE.Vector3(0, 1.3, 4.2), look: new THREE.Vector3(0, 1.05, -1.4) };

export function framing(stop: RoomStop | undefined, kind: "establish" | "closing" | "piece") {
  if (kind === "establish" || !stop) return ESTABLISH;
  if (kind === "closing") return CLOSING;
  const [x, y, z] = stop.anchor.position;
  const h = stop.heightM;
  const look = new THREE.Vector3(x, stop.anchor.kind === "wall" ? y : y + h * 0.5, z);
  // fill ~55% of the free height with a 30 mm-ish lens
  const dist = Math.max(0.75, (Math.max(h, stop.widthM * 0.8) / 0.55) * 1.05);
  let dir: THREE.Vector3;
  let eye: number;
  if (stop.anchor.kind === "wall") {
    dir = new THREE.Vector3(-1, 0, 0.25).normalize();
    eye = 1.55;
  } else if (stop.anchor.kind === "raised") {
    dir = new THREE.Vector3(x * -0.12, 0, 1).normalize();
    eye = Math.min(2.1, Math.max(1.35, y + h * 0.55));
  } else {
    dir = new THREE.Vector3(x * -0.15, 0, 1).normalize();
    eye = 1.15;
  }
  const pos = look.clone().addScaledVector(dir, dist);
  pos.y = Math.max(eye, look.y + dist * Math.tan((14 * Math.PI) / 180) * (stop.anchor.kind === "floor" ? 1 : 0.35));
  pos.y = Math.min(2.1, Math.max(1.0, pos.y));
  return { pos, look };
}

/* ---------- a piece ---------- */

function useNormalised(object: THREE.Object3D, heightM: number) {
  return useMemo(() => {
    const clone = object.clone(true);
    clone.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    const box = new THREE.Box3().setFromObject(clone);
    const size = box.getSize(new THREE.Vector3());
    const s = size.y > 0 ? heightM / size.y : 1;
    clone.scale.setScalar(s);
    const b2 = new THREE.Box3().setFromObject(clone);
    const c = b2.getCenter(new THREE.Vector3());
    clone.position.set(-c.x, -b2.min.y, -c.z);
    return clone;
  }, [object, heightM]);
}

function GltfPiece({ url, heightM }: { url: string; heightM: number }) {
  const gltf = useGLTF(asset(url));
  const obj = useNormalised(gltf.scene, heightM);
  return <primitive object={obj} />;
}

/** Representative stand-in where no model has been made yet: a turned form in the piece's material. */
function StandInPiece({ stop }: { stop: RoomStop }) {
  const mats = stop.materials.join(" ").toLowerCase();
  const metal = /brass|bronze|bell|copper|silver|metal|dhokra/.test(mats);
  const wood = /wood|teak|sheesham|rosewood/.test(mats);
  const colour = metal ? "#b8893a" : wood ? "#7b4a2a" : /stone|marble/.test(mats) ? "#d9ccb4" : "#a65a3a";
  const h = stop.heightM;
  const w = Math.min(stop.widthM, h * 1.4) / 2;
  const profile = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const r = w * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 0.8) * (t > 0.86 ? 0.62 + (t - 0.86) * 1.6 : 1);
      pts.push(new THREE.Vector2(Math.max(0.004, r), t * h));
    }
    return pts;
  }, [h, w]);
  if (stop.flat) {
    const wall = stop.anchor.kind === "wall";
    return (
      <mesh position={wall ? [0, 0, 0] : [0, h / 2, 0]} rotation={wall ? [0, 0, 0] : [-0.18, 0, 0]} castShadow>
        <boxGeometry args={wall ? [0.03, h, stop.widthM] : [stop.widthM, h, 0.02]} />
        <meshStandardMaterial color="#6e2a2a" roughness={0.8} />
      </mesh>
    );
  }
  return (
    <mesh castShadow receiveShadow>
      <latheGeometry args={[profile, 48]} />
      <meshStandardMaterial color={colour} metalness={metal ? 0.85 : 0} roughness={metal ? 0.33 : 0.6} side={THREE.DoubleSide} />
    </mesh>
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

function Piece({ stop, yaw, onSelect }: { stop: RoomStop; yaw: number; onSelect: (i: number) => void }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (!ref.current) return;
    ref.current.rotation.y = THREE.MathUtils.damp(ref.current.rotation.y, yaw, 9, dt);
  });
  const stand = <StandInPiece stop={stop} />;
  return (
    <group
      position={stop.anchor.position}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(stop.index);
      }}
    >
      <group ref={ref}>
        {stop.model?.glb ? (
          <PieceBoundary fallback={stand}>
            <Suspense fallback={stand}>
              <GltfPiece url={stop.model.glb} heightM={stop.heightM} />
            </Suspense>
          </PieceBoundary>
        ) : (
          stand
        )}
      </group>
    </group>
  );
}

/* ---------- the lamp brought to the piece ---------- */

function PieceLamp({ target, on }: { target: THREE.Vector3 | null; on: boolean }) {
  const light = useRef<THREE.SpotLight>(null);
  const aim = useMemo(() => new THREE.Object3D(), []);
  const { scene } = useThree();
  useEffect(() => {
    scene.add(aim);
    return () => {
      scene.remove(aim);
    };
  }, [scene, aim]);
  useFrame((_, dt) => {
    const l = light.current;
    if (!l) return;
    l.target = aim;
    const want = on && target ? 6 : 0;
    l.intensity = THREE.MathUtils.damp(l.intensity, want, 5, dt);
    if (target) {
      aim.position.lerp(target, Math.min(1, dt * 6));
      l.position.set(aim.position.x + 0.6, aim.position.y + 1.6, aim.position.z + 1.1);
    }
  });
  return <spotLight ref={light} color="#ffc68a" angle={0.38} penumbra={0.85} distance={4} decay={2} intensity={0} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0005} />;
}

/* ---------- camera ---------- */

function CameraRig({ stops, view, calm, onArrive }: { stops: RoomStop[]; view: ViewState; calm: boolean; onArrive: () => void }) {
  const look = useRef(ESTABLISH.look.clone());
  const first = useRef(true);
  const arrived = useRef(true);
  const lastStop = useRef(view.stop);

  // The camera is moved through the frame state (R3F's per-frame mutable store), never a render value.
  useFrame(({ camera }, dt) => {
    const n = stops.length;
    const kind = view.stop === 0 ? "establish" : view.stop > n ? "closing" : "piece";
    const f = framing(stops[view.stop - 1], kind);
    const lookT = f.look.clone();
    const offset = f.pos.clone().sub(f.look);
    // zoom 0.6–1.0 (closer as it drops)
    offset.multiplyScalar(kind === "piece" ? view.zoom : 1);
    // pitch (±8°) about the look point; glance (±8°) at the establishing view
    const sph = new THREE.Spherical().setFromVector3(offset);
    sph.phi = THREE.MathUtils.clamp(sph.phi - view.pitch, 0.6, Math.PI / 2 - 0.02);
    if (kind === "establish") sph.theta += view.glance;
    const posT = lookT.clone().add(new THREE.Vector3().setFromSpherical(sph));
    posT.y = THREE.MathUtils.clamp(posT.y, 1.0, 2.1);

    if (lastStop.current !== view.stop) {
      arrived.current = false;
      const jump = Math.abs(lastStop.current - view.stop) >= 3;
      if (calm || jump) {
        camera.position.copy(posT);
        look.current.copy(lookT);
      }
      lastStop.current = view.stop;
    }
    if (first.current) {
      camera.position.copy(posT);
      look.current.copy(lookT);
      first.current = false;
    }
    // critically damped approach; retargets, never queues
    const k = 2.6;
    camera.position.x = THREE.MathUtils.damp(camera.position.x, posT.x, k, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, posT.y, k, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, posT.z, k, dt);
    look.current.x = THREE.MathUtils.damp(look.current.x, lookT.x, k * 1.2, dt);
    look.current.y = THREE.MathUtils.damp(look.current.y, lookT.y, k * 1.2, dt);
    look.current.z = THREE.MathUtils.damp(look.current.z, lookT.z, k * 1.2, dt);
    camera.lookAt(look.current);
    if (!arrived.current && camera.position.distanceTo(posT) < 0.02) {
      arrived.current = true;
      onArrive();
    }
  });
  return null;
}

/* ---------- loading telemetry ---------- */

function ProgressReporter({ onProgress }: { onProgress: (p: { active: boolean; progress: number }) => void }) {
  const { active, progress } = useProgress();
  useEffect(() => onProgress({ active, progress }), [active, progress, onProgress]);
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

export default function RoomScene({ stops, view, turns, calm, label, onSelect, onArrive, onProgress, onContextLost, onReady }: RoomSceneProps) {
  const occupied = useMemo(() => new Set(stops.map((s) => s.anchor.key)), [stops]);
  const current = view.stop >= 1 && view.stop <= stops.length ? stops[view.stop - 1] : undefined;
  const lampTarget = current ? new THREE.Vector3(current.anchor.position[0], current.anchor.position[1] + current.heightM * 0.5, current.anchor.position[2]) : null;

  return (
    <Canvas
      role="img"
      aria-label={label}
      shadows="soft"
      dpr={[1, 1.75]}
      camera={{ fov: 50, near: 0.05, far: 40, position: ESTABLISH.pos.toArray() }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.NeutralToneMapping;
        gl.toneMappingExposure = 0.9;
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.domElement.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          onContextLost();
        });
        onReady();
      }}
      style={{ touchAction: "none" }}
    >
      <color attach="background" args={["#1d0d0b"]} />
      <fog attach="fog" args={["#2a1610", 7, 14]} />
      <ProgressReporter onProgress={onProgress} />
      <HaveliAlcove daylight={view.daylight ? 1 : 0} occupied={occupied} />
      {stops.map((s, i) => (
        <Piece key={s.slug} stop={s} yaw={turns[i] ?? 0} onSelect={onSelect} />
      ))}
      <PieceLamp target={lampTarget} on={!view.daylight} />
      <CameraRig stops={stops} view={view} calm={calm} onArrive={onArrive} />
    </Canvas>
  );
}
