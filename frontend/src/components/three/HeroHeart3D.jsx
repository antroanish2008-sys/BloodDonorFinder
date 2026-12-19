import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Float, Sparkles } from "@react-three/drei";
import * as THREE from "three";
import ThreeSafeCanvas from "./ThreeSafeCanvas";

function BiconcaveRedBloodCell({ position, scale = 0.25, speed = 1, offset = 0 }) {
  const ref = useRef();

  const geometry = useMemo(() => {
    const geo = new THREE.TorusGeometry(0.45, 0.24, 18, 32);
    geo.scale(1, 1, 0.45);
    return geo;
  }, []);

  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.getElapsedTime() * speed + offset;
    ref.current.rotation.x = Math.sin(t * 0.7) * 0.6;
    ref.current.rotation.y = t * 0.6;
    ref.current.position.y = position[1] + Math.sin(t) * 0.24;
  });

  return (
    <group ref={ref} position={position} scale={scale}>
      <mesh geometry={geometry}>
        <meshStandardMaterial
          color="#e11d48"
          emissive="#7f1d1d"
          emissiveIntensity={0.7}
          roughness={0.28}
          metalness={0.25}
        />
      </mesh>
      <mesh scale={[0.55, 0.55, 0.16]}>
        <sphereGeometry args={[0.5, 16, 16]} />
        <meshStandardMaterial color="#9f1239" emissive="#4c0519" emissiveIntensity={0.5} roughness={0.4} />
      </mesh>
    </group>
  );
}

function GlowingHeartCore({ reducedMotion }) {
  const heartGroup = useRef();
  const ring1 = useRef();
  const ring2 = useRef();

  const heartShapeGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.55);
    s.bezierCurveTo(0, 0.85, -0.55, 1.05, -0.95, 0.68);
    s.bezierCurveTo(-1.35, 0.3, -1.05, -0.35, 0, -1.15);
    s.bezierCurveTo(1.05, -0.35, 1.35, 0.3, 0.95, 0.68);
    s.bezierCurveTo(0.55, 1.05, 0, 0.85, 0, 0.55);
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.45,
      bevelEnabled: true,
      bevelThickness: 0.26,
      bevelSize: 0.2,
      bevelSegments: 8,
    });
    geo.center();
    return geo;
  }, []);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (heartGroup.current) {
      const beat = reducedMotion ? 1 : 1 + Math.pow(Math.max(0, Math.sin(t * 2.8)), 4) * 0.085;
      heartGroup.current.scale.setScalar(beat * 1.05);
      heartGroup.current.rotation.y = reducedMotion ? 0.2 : Math.sin(t * 0.45) * 0.35 + state.pointer.x * 0.35;
      heartGroup.current.rotation.x = reducedMotion ? 0 : state.pointer.y * 0.2;
    }
    if (ring1.current && !reducedMotion) {
      ring1.current.rotation.z = t * 0.35;
      ring1.current.rotation.x = Math.PI / 2.6 + Math.sin(t * 0.4) * 0.1;
    }
    if (ring2.current && !reducedMotion) {
      ring2.current.rotation.z = -t * 0.28;
      ring2.current.rotation.y = t * 0.2;
    }
  });

  return (
    <group>
      <Float speed={reducedMotion ? 0 : 1.6} rotationIntensity={0.2} floatIntensity={0.35}>
        <group ref={heartGroup}>
          <mesh geometry={heartShapeGeo}>
            <meshPhysicalMaterial
              color="#e11d48"
              emissive="#be123c"
              emissiveIntensity={0.85}
              roughness={0.18}
              metalness={0.25}
              clearcoat={0.9}
              clearcoatRoughness={0.12}
            />
          </mesh>
          {/* Inner glowing bio-core */}
          <mesh position={[0, -0.05, 0]}>
            <sphereGeometry args={[0.42, 24, 24]} />
            <meshBasicMaterial color="#fda4af" transparent opacity={0.45} />
          </mesh>
        </group>
      </Float>

      {/* Telemetry Rings */}
      <mesh ref={ring1} rotation={[Math.PI / 2.6, 0.2, 0]}>
        <torusGeometry args={[2.05, 0.018, 12, 90]} />
        <meshBasicMaterial color="#2dd4bf" transparent opacity={0.55} />
      </mesh>
      <mesh ref={ring2} rotation={[-Math.PI / 3.1, -0.3, 0]}>
        <torusGeometry args={[2.45, 0.014, 12, 90]} />
        <meshBasicMaterial color="#fb7185" transparent opacity={0.4} />
      </mesh>
    </group>
  );
}

export default function HeroHeart3D({ reducedMotion = false }) {
  const cells = useMemo(
    () => [
      { pos: [-2.4, 1.1, -0.8], scale: 0.42, speed: 0.9, offset: 0.2 },
      { pos: [2.3, -0.9, -0.5], scale: 0.36, speed: 1.1, offset: 1.4 },
      { pos: [-1.9, -1.4, 0.6], scale: 0.3, speed: 0.85, offset: 2.3 },
      { pos: [2.1, 1.35, -1.1], scale: 0.38, speed: 1.05, offset: 3.1 },
      { pos: [0.4, 2.0, -1.5], scale: 0.28, speed: 0.8, offset: 4.5 },
      { pos: [-0.8, -2.0, -1.0], scale: 0.32, speed: 1.0, offset: 5.2 },
    ],
    []
  );

  const fallback = (
    <div className="w-full h-full flex items-center justify-center">
      <div className="w-56 h-56 rounded-full bg-gradient-to-br from-rose-600/40 via-rose-900/30 to-teal-500/20 border border-rose-400/40 flex flex-col items-center justify-center shadow-[0_0_60px_rgba(225,29,72,0.4)]">
        <span className="text-4xl font-bold text-rose-300">LifeLink 3D</span>
        <span className="text-xs text-teal-300 mt-1">Interactive Medical Core</span>
      </div>
    </div>
  );

  if (reducedMotion) {
    return fallback;
  }

  return (
    <ThreeSafeCanvas fallback={fallback} camera={{ position: [0, 0, 6.2], fov: 44 }}>
      <ambientLight intensity={0.75} />
      <pointLight position={[3, 3, 4]} intensity={2.5} color="#fb7185" />
      <pointLight position={[-4, -2, 3]} intensity={1.8} color="#2dd4bf" />
      <spotLight position={[0, 5, 5]} angle={0.5} intensity={1.5} color="#ffffff" />

      <GlowingHeartCore reducedMotion={reducedMotion} />
      {cells.map((c, idx) => (
        <BiconcaveRedBloodCell
          key={idx}
          position={c.pos}
          scale={c.scale}
          speed={c.speed}
          offset={c.offset}
        />
      ))}
      <Sparkles count={70} scale={6.5} size={2.2} speed={0.45} color="#2dd4bf" opacity={0.55} />
      <Sparkles count={45} scale={6} size={2.5} speed={0.35} color="#fb7185" opacity={0.5} />
    </ThreeSafeCanvas>
  );
}
