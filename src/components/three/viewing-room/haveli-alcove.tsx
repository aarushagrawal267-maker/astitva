"use client";

/**
 * The Haveli Alcove (§5B.8): a 6.4 × 3.4 m baithak seen through a trabeated opening on toda brackets.
 * Demo environment, art-directed in code while the commissioned artist's room is pending:
 * araish lime plaster over a sandstone dado to 1.0 m, a dark central dwar, a hand-cut jaali on the left
 * wall throwing its pool in front of the chowki (never on an anchor), a brass deepak at ~1900 K on the sill,
 * a new oiled-teak chowki and bajot. All surface detail is painted procedurally into canvas textures so the
 * light reads "baked": soft, warm, no hard CG edges. No text or logos are drawn inside the scene.
 */
import { useMemo } from "react";
import * as THREE from "three";

const W = 6.4; // room width
const D = 4.0; // room depth (back wall z = -2, opening z = +2)
const H = 3.4;
const BACK = -D / 2;
const FRONT = D / 2;

/* ---------- procedural textures ---------- */

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function canvasTexture(size: number, paint: (g: CanvasRenderingContext2D, s: number) => void, repeat: [number, number] = [1, 1]) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  if (g) paint(g, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 4;
  return t;
}

function mottle(g: CanvasRenderingContext2D, s: number, seed: number, colours: string[], count: number, rMin: number, rMax: number, alpha: number) {
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    const x = r() * s;
    const y = r() * s;
    const rad = rMin + r() * (rMax - rMin);
    const grad = g.createRadialGradient(x, y, 0, x, y, rad);
    const col = colours[Math.floor(r() * colours.length)] ?? "#000";
    grad.addColorStop(0, col);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.globalAlpha = alpha * (0.4 + r() * 0.6);
    g.fillStyle = grad;
    // draw wrapped so the tile is seamless
    for (const dx of [-s, 0, s]) for (const dy of [-s, 0, s]) {
      g.save();
      g.translate(dx, dy);
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      g.restore();
    }
  }
  g.globalAlpha = 1;
}

function usePlaster() {
  return useMemo(
    () =>
      canvasTexture(
        512,
        (g, s) => {
          g.fillStyle = "#e9dcc4";
          g.fillRect(0, 0, s, s);
          mottle(g, s, 7, ["#f4ead6", "#dccbb0", "#efe2c9", "#d6c3a4"], 160, 30, 140, 0.35);
          mottle(g, s, 19, ["#c9b393"], 40, 4, 18, 0.18); // trowel pits
        },
        [3, 1.6],
      ),
    [],
  );
}

function useSandstone() {
  return useMemo(
    () =>
      canvasTexture(
        512,
        (g, s) => {
          g.fillStyle = "#c79a62";
          g.fillRect(0, 0, s, s);
          const r = rng(3);
          for (let y = 0; y < s; y += 2) {
            const v = Math.sin(y * 0.045) * 0.5 + Math.sin(y * 0.17 + 1.3) * 0.3 + (r() - 0.5) * 0.4;
            g.fillStyle = v > 0 ? `rgba(226,180,120,${v * 0.25})` : `rgba(140,92,50,${-v * 0.22})`;
            g.fillRect(0, y, s, 2);
          }
          mottle(g, s, 11, ["#b5834d", "#dcb07a"], 90, 10, 60, 0.25);
          // ashlar joints
          g.strokeStyle = "rgba(96,62,32,0.35)";
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(0, s / 2);
          g.lineTo(s, s / 2);
          for (const [x, y0, y1] of [[s * 0.25, 0, s / 2], [s * 0.75, 0, s / 2], [0, s / 2, s], [s * 0.5, s / 2, s]] as const) {
            g.moveTo(x, y0);
            g.lineTo(x, y1);
          }
          g.stroke();
        },
        [4, 1],
      ),
    [],
  );
}

function useTeak(seed = 5) {
  return useMemo(
    () =>
      canvasTexture(
        512,
        (g, s) => {
          g.fillStyle = "#7a4a26";
          g.fillRect(0, 0, s, s);
          const r = rng(seed);
          for (let i = 0; i < 140; i++) {
            const x0 = r() * s;
            const amp = 4 + r() * 14;
            const ph = r() * 6;
            g.strokeStyle = r() > 0.5 ? `rgba(60,32,14,${0.15 + r() * 0.25})` : `rgba(168,110,62,${0.1 + r() * 0.2})`;
            g.lineWidth = 0.6 + r() * 2.2;
            g.beginPath();
            for (let y = -10; y <= s + 10; y += 8) {
              const x = x0 + Math.sin(y * 0.012 + ph) * amp + Math.sin(y * 0.05 + ph * 2) * 2;
              if (y === -10) g.moveTo(x, y);
              else g.lineTo(x, y);
            }
            g.stroke();
          }
          mottle(g, s, seed + 9, ["#8e5a30", "#5d3518"], 30, 20, 90, 0.2);
        },
        [1, 1],
      ),
    [seed],
  );
}

function useFloor() {
  return useMemo(
    () =>
      canvasTexture(
        1024,
        (g, s) => {
          // lime-washed Jodhpur stone slabs, 4 × 4 per tile, slightly irregular
          g.fillStyle = "#bfa07a";
          g.fillRect(0, 0, s, s);
          const r = rng(23);
          const n = 4;
          const c = s / n;
          for (let i = 0; i < n; i++)
            for (let j = 0; j < n; j++) {
              const l = 168 + Math.floor(r() * 26);
              g.fillStyle = `rgb(${l + 22},${l},${l - 34})`;
              g.fillRect(i * c + 3, j * c + 3, c - 6, c - 6);
            }
          mottle(g, s, 29, ["#d8c09a", "#a98a62", "#cdb28a"], 260, 20, 120, 0.25);
          // a worn path toward the chowki: lighter, polished
          const grad = g.createRadialGradient(s / 2, s * 0.7, 10, s / 2, s * 0.7, s * 0.4);
          grad.addColorStop(0, "rgba(240,224,196,0.25)");
          grad.addColorStop(1, "rgba(240,224,196,0)");
          g.fillStyle = grad;
          g.fillRect(0, 0, s, s);
        },
        [2, 1.3],
      ),
    [],
  );
}

/* ---------- jaali (hand-cut, irregular) ---------- */

function useJaaliGeometry() {
  return useMemo(() => {
    const w = 1.1;
    const h = 1.5;
    const shape = new THREE.Shape();
    // pointed-arch outline
    shape.moveTo(-w / 2, 0);
    shape.lineTo(w / 2, 0);
    shape.lineTo(w / 2, h * 0.72);
    shape.quadraticCurveTo(w / 2, h * 0.95, 0, h);
    shape.quadraticCurveTo(-w / 2, h * 0.95, -w / 2, h * 0.72);
    shape.closePath();
    const r = rng(41);
    const cols = 7;
    const cell = (w - 0.12) / cols;
    for (let row = 0; row < 12; row++) {
      const y = 0.08 + row * cell + cell / 2;
      const offset = row % 2 ? cell / 2 : 0;
      for (let col = 0; col < cols; col++) {
        const x = -w / 2 + 0.06 + col * cell + cell / 2 + offset;
        if (x > w / 2 - 0.08) continue;
        // stay inside the arch
        const limit = y < h * 0.72 ? w / 2 - 0.07 : (w / 2 - 0.07) * (1 - (y - h * 0.72) / (h * 0.28)) - 0.03;
        if (Math.abs(x) > limit || y > h - 0.1) continue;
        // eight-pointed star, each hand-cut slightly differently
        const hole = new THREE.Path();
        const rad = cell * (0.36 + r() * 0.05);
        const inner = rad * (0.55 + r() * 0.06);
        const rot = (r() - 0.5) * 0.12;
        for (let k = 0; k < 16; k++) {
          const a = rot + (k / 16) * Math.PI * 2;
          const rr = k % 2 ? inner : rad;
          const px = x + Math.cos(a) * rr;
          const py = y + Math.sin(a) * rr;
          if (k === 0) hole.moveTo(px, py);
          else hole.lineTo(px, py);
        }
        hole.closePath();
        shape.holes.push(hole);
      }
    }
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false, curveSegments: 6 });
    geo.translate(0, 0, -0.04);
    return geo;
  }, []);
}

/* ---------- pieces of furniture ---------- */

function Chowki({ teak }: { teak: THREE.Texture }) {
  // ~90 × 60 cm, 35 cm high, new oiled teak with turned legs and a carved apron
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map: teak, roughness: 0.42, metalness: 0.0, color: "#c98b55" }), [teak]);
  const legs: [number, number][] = [[-0.4, -0.25], [0.4, -0.25], [-0.4, 0.25], [0.4, 0.25]];
  return (
    <group position={[0, 0, -0.55]}>
      <mesh material={mat} position={[0, 0.33, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.9, 0.04, 0.6]} />
      </mesh>
      <mesh material={mat} position={[0, 0.285, 0]} castShadow>
        <boxGeometry args={[0.84, 0.05, 0.54]} />
      </mesh>
      {legs.map(([x, z]) => (
        <mesh key={`${x}${z}`} material={mat} position={[x, 0.135, z]} castShadow>
          <latheGeometry args={[[0.025, 0.035, 0.03, 0.04, 0.028, 0.03, 0.022].map((r, i) => new THREE.Vector2(r, i * 0.044)), 16]} />
        </mesh>
      ))}
    </group>
  );
}

function Bajot({ teak }: { teak: THREE.Texture }) {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map: teak, roughness: 0.5, color: "#b07848" }), [teak]);
  return (
    <group position={[1.45, 0, -0.85]}>
      <mesh material={mat} position={[0, 0.285, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.55, 0.03, 0.4]} />
      </mesh>
      {([[-0.24, -0.16], [0.24, -0.16], [-0.24, 0.16], [0.24, 0.16]] as const).map(([x, z]) => (
        <mesh key={`${x}${z}`} material={mat} position={[x, 0.135, z]} castShadow>
          <boxGeometry args={[0.04, 0.27, 0.04]} />
        </mesh>
      ))}
    </group>
  );
}

function Diya({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh castShadow>
        <sphereGeometry args={[0.045, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
        <meshStandardMaterial color="#b5862f" metalness={0.9} roughness={0.32} side={THREE.DoubleSide} />
      </mesh>
      {/* static flame: an emissive teardrop, never flickers (§3.28) */}
      <mesh position={[0, 0.035, 0]} scale={[0.6, 1.4, 0.6]}>
        <sphereGeometry args={[0.012, 12, 12]} />
        <meshBasicMaterial color="#ffd9a0" toneMapped={false} />
      </mesh>
      <pointLight position={[0, 0.07, 0.04]} color="#ff9a3d" intensity={0.9} distance={2.4} decay={2} />
    </group>
  );
}

/* ---------- the room ---------- */

export interface HaveliAlcoveProps {
  /** 0 = lamp-light, 1 = "See in daylight". */
  daylight: number;
  /** Which anchors hold a piece; empty ones stay unlit. */
  occupied: Set<string>;
}

export function HaveliAlcove({ daylight }: HaveliAlcoveProps) {
  const plaster = usePlaster();
  const sandstone = useSandstone();
  const floor = useFloor();
  const teak = useTeak(5);
  const teakDark = useTeak(13);
  const jaali = useJaaliGeometry();

  const plasterMat = useMemo(() => new THREE.MeshStandardMaterial({ map: plaster, roughness: 0.62, color: "#fff4e4" }), [plaster]);
  const stoneMat = useMemo(() => new THREE.MeshStandardMaterial({ map: sandstone, roughness: 0.85 }), [sandstone]);
  const floorMat = useMemo(() => new THREE.MeshStandardMaterial({ map: floor, roughness: 0.7 }), [floor]);
  const darkTeakMat = useMemo(() => new THREE.MeshStandardMaterial({ map: teakDark, roughness: 0.55, color: "#6a3f22" }), [teakDark]);
  const jaaliMat = useMemo(() => new THREE.MeshStandardMaterial({ map: sandstone, roughness: 0.9, color: "#e8c08a" }), [sandstone]);

  const dado = 1.0;
  // left wall with the jaali opening cut through, so the sun enters only through the jaali
  const leftWall = useMemo(() => {
    const sh = new THREE.Shape();
    sh.moveTo(-D / 2, dado);
    sh.lineTo(D / 2, dado);
    sh.lineTo(D / 2, H);
    sh.lineTo(-D / 2, H);
    sh.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-1.1, 1.05);
    hole.lineTo(0, 1.05);
    hole.lineTo(0, 2.55);
    hole.lineTo(-1.1, 2.55);
    hole.closePath();
    sh.holes.push(hole);
    const g = new THREE.ShapeGeometry(sh);
    const thick = new THREE.ExtrudeGeometry(sh, { depth: 0.2, bevelEnabled: false });
    thick.translate(0, 0, -0.2);
    g.dispose();
    return thick;
  }, []);
  const lamp = 1 - daylight;

  return (
    <group>
      {/* light: baked-feeling late afternoon, exposure fixed by the renderer (§5B.8) */}
      <hemisphereLight args={["#ffe9cc", "#5a3a22", 0.35 + daylight * 0.9]} />
      <ambientLight color="#ffd8b0" intensity={0.12 + daylight * 0.25} />
      {/* the sun through the jaali (left wall) — its pool falls in front of the chowki */}
      <directionalLight
        position={[-7.5, 4.2, 1.6]}
        target-position={[-0.5, 0, 0.3]}
        color="#ffcf8f"
        intensity={2.6 * (0.55 + lamp * 0.45)}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
        shadow-camera-far={20}
        shadow-bias={-0.0004}
        shadow-radius={4}
      />
      {/* warm bounce from the floor pool onto the back wall */}
      <pointLight position={[-0.4, 0.4, 0.4]} color="#ffb070" intensity={0.6 * lamp + 0.2} distance={5} decay={2} />
      {/* daylight fill from the opening */}
      <directionalLight position={[0, 2.5, 6]} color="#fff6ea" intensity={0.25 + daylight * 1.4} />

      {/* floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={floorMat} receiveShadow>
        <planeGeometry args={[W, D + 1.2]} />
      </mesh>

      {/* walls: plaster above, sandstone dado below */}
      {(
        [
          { pos: [0, 0, BACK] as const, rot: 0, w: W },
          { pos: [-W / 2, 0, 0] as const, rot: Math.PI / 2, w: D },
          { pos: [W / 2, 0, 0] as const, rot: -Math.PI / 2, w: D },
        ]
      ).map(({ pos, rot, w }, i) => (
        <group key={i} position={[pos[0], pos[1], pos[2]]} rotation={[0, rot, 0]}>
          {i === 1 ? (
            <mesh geometry={leftWall} material={plasterMat} receiveShadow castShadow />
          ) : (
            <mesh position={[0, dado + (H - dado) / 2, 0]} material={plasterMat} receiveShadow castShadow>
              <planeGeometry args={[w, H - dado]} />
            </mesh>
          )}
          <mesh position={[0, dado / 2, 0.012]} material={stoneMat} receiveShadow castShadow>
            <boxGeometry args={[w, dado, 0.024]} />
          </mesh>
          {/* dado cap moulding */}
          <mesh position={[0, dado + 0.02, 0.03]} material={stoneMat} castShadow>
            <boxGeometry args={[w, 0.04, 0.06]} />
          </mesh>
        </group>
      ))}

      {/* ceiling with teak beams */}
      <mesh position={[0, H, 0]} rotation={[Math.PI / 2, 0, 0]} material={plasterMat}>
        <planeGeometry args={[W, D]} />
      </mesh>
      {[-1.5, -0.5, 0.5, 1.5].map((z) => (
        <mesh key={z} position={[0, H - 0.09, z]} material={darkTeakMat} castShadow>
          <boxGeometry args={[W, 0.18, 0.14]} />
        </mesh>
      ))}

      {/* the dwar: a dark central door in a carved teak frame */}
      <group position={[0, 0, BACK + 0.01]}>
        <mesh position={[0, 1.05, 0.005]}>
          <planeGeometry args={[1.0, 2.1]} />
          <meshStandardMaterial color="#2a170c" roughness={0.9} />
        </mesh>
        {[-0.56, 0.56].map((x) => (
          <mesh key={x} position={[x, 1.1, 0.04]} material={darkTeakMat} castShadow>
            <boxGeometry args={[0.12, 2.2, 0.08]} />
          </mesh>
        ))}
        <mesh position={[0, 2.24, 0.04]} material={darkTeakMat} castShadow>
          <boxGeometry args={[1.36, 0.14, 0.1]} />
        </mesh>
        {/* door leaves with brass studs */}
        {[-0.25, 0.25].map((x) => (
          <group key={x} position={[x, 1.05, 0.02]}>
            <mesh material={darkTeakMat}>
              <boxGeometry args={[0.48, 2.06, 0.03]} />
            </mesh>
            {[-0.7, -0.2, 0.3, 0.8].map((y) =>
              [-0.15, 0.15].map((sx) => (
                <mesh key={`${y}${sx}`} position={[sx, y, 0.02]}>
                  <sphereGeometry args={[0.012, 8, 6]} />
                  <meshStandardMaterial color="#9c7a3a" metalness={0.8} roughness={0.4} />
                </mesh>
              )),
            )}
          </group>
        ))}
      </group>

      {/* ledges either side of the dwar (0.95 m) */}
      {[-1.0, 1.0].map((x) => (
        <mesh key={x} position={[x, 0.93, BACK + 0.14]} material={stoneMat} castShadow receiveShadow>
          <boxGeometry args={[0.6, 0.04, 0.28]} />
        </mesh>
      ))}

      {/* raised niches (sill 1.10 m), recessed with cusped heads */}
      {[-2.35, 2.35].map((x) => (
        <group key={x} position={[x, 0, BACK]}>
          <mesh position={[0, 1.38, 0.02]}>
            <planeGeometry args={[0.52, 0.6]} />
            <meshStandardMaterial color="#c9b190" roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.08, 0.1]} material={stoneMat} castShadow receiveShadow>
            <boxGeometry args={[0.62, 0.05, 0.22]} />
          </mesh>
          {[-0.28, 0.28].map((sx) => (
            <mesh key={sx} position={[sx, 1.38, 0.08]} material={plasterMat}>
              <boxGeometry args={[0.06, 0.62, 0.16]} />
            </mesh>
          ))}
          <mesh position={[0, 1.74, 0.08]} material={plasterMat}>
            <boxGeometry args={[0.62, 0.12, 0.16]} />
          </mesh>
        </group>
      ))}

      {/* sandstone plinth, left */}
      <mesh position={[-1.45, 0.225, -0.85]} material={stoneMat} castShadow receiveShadow>
        <boxGeometry args={[0.5, 0.45, 0.4]} />
      </mesh>

      <Chowki teak={teak} />
      <Bajot teak={teak} />

      {/* the jaali in the left wall, with its sill and the deepak */}
      <group position={[-W / 2 + 0.02, 1.05, 0.55]} rotation={[0, Math.PI / 2, 0]}>
        <mesh geometry={jaali} material={jaaliMat} castShadow />
        <mesh position={[0, -0.03, 0.12]} material={stoneMat} castShadow receiveShadow>
          <boxGeometry args={[1.25, 0.06, 0.26]} />
        </mesh>
        {/* the bright sky beyond, seen through the holes */}
        <mesh position={[0, 0.75, -0.2]}>
          <planeGeometry args={[1.4, 1.8]} />
          <meshBasicMaterial color="#ffe2b0" toneMapped={false} />
        </mesh>
      </group>
      {/* wall around the jaali is solid: cut the plaster in front with a thin reveal */}
      <Diya position={[-W / 2 + 0.16, 1.05, 0.95]} />

      {/* trabeated opening on toda brackets — the visitor stands just outside */}
      <group position={[0, 0, FRONT]}>
        {[-2.2, 2.2].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <mesh position={[0, 1.35, 0]} material={stoneMat} castShadow>
              <boxGeometry args={[0.26, 2.7, 0.26]} />
            </mesh>
            {/* toda bracket */}
            <mesh position={[x < 0 ? 0.22 : -0.22, 2.58, 0]} rotation={[0, 0, x < 0 ? -0.6 : 0.6]} material={stoneMat}>
              <boxGeometry args={[0.36, 0.12, 0.22]} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 2.82, 0]} material={stoneMat} castShadow>
          <boxGeometry args={[4.8, 0.24, 0.32]} />
        </mesh>
        {/* front wall returns */}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * (2.33 + 0.43), H / 2, 0]} material={plasterMat}>
            <boxGeometry args={[0.86, H, 0.3]} />
          </mesh>
        ))}
        <mesh position={[0, 3.1, 0]} material={plasterMat}>
          <boxGeometry args={[W, 0.6, 0.3]} />
        </mesh>
      </group>

      {/* a dhurrie in front of the chowki, inside the jaali's pool */}
      <mesh position={[-0.2, 0.004, 0.45]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[1.6, 0.9]} />
        <meshStandardMaterial color="#8a3a2c" roughness={0.95} />
      </mesh>
    </group>
  );
}

export const ROOM_BOUNDS = { W, D, H, BACK, FRONT };
