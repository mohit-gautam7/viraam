import { Float, Sparkles } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';

function Sculpture() {
  const group = useRef<THREE.Group>(null);
  useFrame((state, delta) => {
    if (!group.current) return;
    group.current.rotation.y += delta * 0.08;
    const x = (state.pointer.x * Math.PI) / 18;
    const y = (state.pointer.y * Math.PI) / 22;
    group.current.rotation.x = THREE.MathUtils.lerp(group.current.rotation.x, -y, 0.04);
    group.current.rotation.z = THREE.MathUtils.lerp(group.current.rotation.z, x * 0.5, 0.04);
  });

  const bars = Array.from({ length: 16 }, (_, i) => {
    const angle = (i / 16) * Math.PI * 2;
    const height = 0.24 + ((i * 7) % 9) * 0.055;
    return { angle, height, key: i };
  });

  return (
    <group ref={group} rotation={[0.22, 0, -0.1]}>
      <Float speed={1.15} rotationIntensity={0.25} floatIntensity={0.45}>
        <mesh rotation={[Math.PI / 2.4, 0.2, 0]}>
          <torusGeometry args={[1.48, 0.14, 36, 140]} />
          <meshStandardMaterial color="#D2622C" metalness={0.62} roughness={0.26} />
        </mesh>
        <mesh rotation={[Math.PI / 2.1, -0.3, 0.2]}>
          <torusGeometry args={[1.02, 0.035, 20, 120]} />
          <meshStandardMaterial color="#F6F2E9" metalness={0.45} roughness={0.3} />
        </mesh>
        <mesh rotation={[0.2, 0.4, 0]}>
          <icosahedronGeometry args={[0.44, 1]} />
          <meshStandardMaterial color="#167D6C" metalness={0.65} roughness={0.22} flatShading />
        </mesh>
        {bars.map(({ angle, height, key }) => (
          <mesh key={key} position={[Math.cos(angle) * 1.45, -0.55, Math.sin(angle) * 1.45]}>
            <boxGeometry args={[0.055, height, 0.055]} />
            <meshStandardMaterial color={key % 5 === 0 ? '#B53A2B' : '#F0BE9F'} metalness={0.35} roughness={0.4} transparent opacity={0.75} />
          </mesh>
        ))}
      </Float>
      <Sparkles count={46} scale={5} size={1.2} speed={0.18} color="#F0BE9F" opacity={0.5} />
    </group>
  );
}

export default function ThreeHero() {
  return (
    <Canvas
      camera={{ position: [0, 0.25, 4.4], fov: 42 }}
      dpr={[1, 1.6]}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      aria-hidden="true"
    >
      <ambientLight intensity={0.55} />
      <directionalLight position={[4, 6, 4]} intensity={2.2} color="#FFE9D6" />
      <directionalLight position={[-4, -2, 2]} intensity={0.8} color="#6DBBAA" />
      <pointLight position={[0, 2, 3]} intensity={1.2} color="#F0BE9F" />
      <Sculpture />
    </Canvas>
  );
}
