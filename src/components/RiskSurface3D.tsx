// Rotatable, zoomable 3D surface: x = risk per trade (%), y = volatility multiplier,
// z = median max drawdown (%) from bootstrapping the trader's own R-multiples.
// Rendered on demand (no continuous frame loop); callers provide a 2D table fallback.
import { Html, OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber';
import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';

export interface SurfaceProps {
  risks: number[];
  vols: number[];
  /** z[volIndex][riskIndex] */
  z: number[][];
  current: { risk: number; vol: number };
  zLabel?: string;
  /** Landing-page mode: no labels/controls, gentle pointer parallax. */
  ambient?: boolean;
  /** Pause rendering (offscreen or reduced motion). */
  paused?: boolean;
}

const W = 4;
const D = 3;
const H = 2.4;

// Perceptually ordered ramp: deep violet → blue → teal → emerald → lime → amber (viridis-like).
const RAMP = ['#3b1f6e', '#2c4f8a', '#1f7f8c', '#2fae7a', '#9bd35a', '#f2c26b'].map((c) => new THREE.Color(c));
function ramp(t: number): THREE.Color {
  const x = Math.max(0, Math.min(0.9999, t)) * (RAMP.length - 1);
  const i = Math.floor(x);
  return RAMP[i].clone().lerp(RAMP[i + 1], x - i);
}

function Parallax({ children }: { children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (!g.current) return;
    g.current.rotation.y = THREE.MathUtils.lerp(g.current.rotation.y, state.pointer.x * 0.35, 0.05);
    g.current.rotation.x = THREE.MathUtils.lerp(g.current.rotation.x, -state.pointer.y * 0.12, 0.05);
  });
  return <group ref={g}>{children}</group>;
}

function Surface({ risks, vols, z, current, zLabel = 'Median max drawdown', ambient }: SurfaceProps) {
  const [hover, setHover] = useState<{ i: number; j: number; p: THREE.Vector3 } | null>(null);
  const zMax = Math.max(1, ...z.flat());
  const nx = risks.length;
  const ny = vols.length;
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    for (let j = 0; j < ny; j += 1) {
      for (let i = 0; i < nx; i += 1) {
        const v = z[j][i];
        pos.push((i / (nx - 1) - 0.5) * W, (v / zMax) * H, (0.5 - j / (ny - 1)) * D);
        const c = ramp(v / zMax);
        col.push(c.r, c.g, c.b);
      }
    }
    for (let j = 0; j < ny - 1; j += 1) {
      for (let i = 0; i < nx - 1; i += 1) {
        const a = j * nx + i;
        idx.push(a, a + 1, a + nx, a + 1, a + nx + 1, a + nx);
      }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }, [nx, ny, z, zMax]);

  const at = (i: number, j: number, lift = 0) => new THREE.Vector3((i / (nx - 1) - 0.5) * W, (z[j][i] / zMax) * H + lift, (0.5 - j / (ny - 1)) * D);
  const onMove = (e: ThreeEvent<PointerEvent>) => {
    if (ambient) return;
    e.stopPropagation();
    const i = Math.max(0, Math.min(nx - 1, Math.round((e.point.x / W + 0.5) * (nx - 1))));
    const j = Math.max(0, Math.min(ny - 1, Math.round((0.5 - e.point.z / D) * (ny - 1))));
    setHover({ i, j, p: at(i, j) });
  };

  const ci = risks.reduce((best, r, k) => (Math.abs(r - current.risk) < Math.abs(risks[best] - current.risk) ? k : best), 0);
  const cj = vols.reduce((best, v, k) => (Math.abs(v - current.vol) < Math.abs(vols[best] - current.vol) ? k : best), 0);

  const tick = 'pointer-events-none select-none whitespace-nowrap font-mono text-[10px] text-ink-500';
  const body = (
    <>
      <mesh geometry={geometry} onPointerMove={onMove} onPointerOut={() => setHover(null)}>
        <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.5} metalness={0.08} />
      </mesh>
      <mesh geometry={geometry} position={[0, 0.003, 0]}>
        <meshBasicMaterial wireframe color="#ffffff" transparent opacity={ambient ? 0.14 : 0.1} />
      </mesh>
      <gridHelper args={[W, nx - 1, '#2a3a48', '#1c2833']} position={[0, -0.002, 0]} scale={[1, 1, D / W]} />
      <mesh position={at(ci, cj, 0.07)}>
        <sphereGeometry args={[0.075, 24, 24]} />
        <meshStandardMaterial color="#ffffff" emissive="#4FE3A6" emissiveIntensity={1} />
      </mesh>
    </>
  );

  if (ambient) {
    return (
      <>
        <ambientLight intensity={0.8} />
        <directionalLight position={[3, 6, 4]} intensity={1.5} />
        <Parallax>{body}</Parallax>
      </>
    );
  }

  return (
    <>
      <ambientLight intensity={0.8} />
      <directionalLight position={[3, 6, 4]} intensity={1.4} />
      {body}
      {risks.map((r, i) =>
        i % 2 === 0 ? (
          <Html key={`r${r}`} position={[(i / (nx - 1) - 0.5) * W, -0.05, D / 2 + 0.28]} center>
            <span className={tick}>{r}%</span>
          </Html>
        ) : null,
      )}
      {vols.map((v, j) => j % 2 === 0 && (
        <Html key={`v${v}`} position={[W / 2 + 0.32, -0.05, (0.5 - j / (ny - 1)) * D]} center>
          <span className={tick}>{v}×</span>
        </Html>
      ))}
      <Html position={[0, -0.05, D / 2 + 0.65]} center>
        <span className={tick}>Risk per trade (% of equity) →</span>
      </Html>
      <Html position={[W / 2 + 0.85, -0.05, 0]} center>
        <span className={tick}>Volatility ×</span>
      </Html>
      <Html position={[-W / 2, H + 0.2, -D / 2]} center>
        <span className={tick}>↑ {zLabel} (peak {zMax.toFixed(0)}%)</span>
      </Html>
      {hover && (
        <Html position={hover.p} center style={{ pointerEvents: 'none', transform: 'translateY(-38px)' }}>
          <div className="whitespace-nowrap rounded-lg border border-paper-line bg-paper-card px-2.5 py-1.5 text-[10px] text-ink-700 shadow-lift">
            <div className="font-semibold text-ink-900">{z[hover.j][hover.i].toFixed(1)}% median max drawdown</div>
            <div className="mono">risk {risks[hover.i]}% · volatility {vols[hover.j]}×</div>
          </div>
        </Html>
      )}
      <OrbitControls enablePan={false} minDistance={4} maxDistance={11} maxPolarAngle={Math.PI / 2.05} target={[0, 0.7, 0]} makeDefault />
    </>
  );
}

export default function RiskSurface3D(props: SurfaceProps) {
  return (
    <Canvas
      frameloop={props.paused ? 'demand' : props.ambient ? 'always' : 'demand'}
      dpr={[1, 1.5]}
      camera={{ position: props.ambient ? [-4.4, 4.0, 6.4] : [-4.8, 4.2, 6.6], fov: 38 }}
      onCreated={({ camera }) => camera.lookAt(0, 0.7, 0)}
      gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
      role="img"
      aria-label={`3D surface of ${props.zLabel ?? 'median max drawdown'} by risk per trade and volatility`}
    >
      <Surface {...props} />
    </Canvas>
  );
}
