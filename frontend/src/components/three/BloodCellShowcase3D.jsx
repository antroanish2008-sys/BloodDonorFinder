import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Float, OrbitControls, Sparkles } from "@react-three/drei";
import * as THREE from "three";
import ThreeSafeCanvas from "./ThreeSafeCanvas";

function MainBloodCell({ reducedMotion, accentColor }) {
  const ref = useRef();
  const outerGeo = useMemo(() => {
    const g = new THREE.TorusGeometry(1.15, 0.56, 28, 64);
    g.scale(1, 1, 0.44);
    return g;
  }, []);

  useFrame((state) => {
    if (!ref.current || reducedMotion) return;
    const t = state.clock.getElapsedTime();
    ref.current.rotation.y = t * 0.45;
    ref.current.rotation.x = Math.sin(t * 0.6) * 0.35;
  });

  return (
    <group>
      <Float speed={reducedMotion ? 0 : 1.5} floatIntensity={0.4}>
        <group ref={ref}>
          <mesh geometry={outerGeo}>
            <meshPhysicalMaterial
              color="#e11d48"
              emissive="#881337"
              emissiveIntensity={0.65}
              roughness={0.22}
              metalness={0.2}
              clearcoat={0.85}
            />
          </mesh>
          <mesh scale={[0.72, 0.72, 0.24]}>
            <sphereGeometry args={[1.0, 32, 32]} />
            <meshStandardMaterial color="#9f1239" emissive="#4c0519" emissiveIntensity={0.5} roughness={0.4} />
          </mesh>
        </group>
      </Float>
      <mesh rotation={[Math.PI / 2.4, 0.2, 0]}>
        <torusGeometry args={[2.1, 0.02, 12, 80]} />
        <meshBasicMaterial color={accentColor} transparent opacity={0.55} />
      </mesh>
    </group>
  );
}

export default function BloodCellShowcase3D({ reducedMotion = false, selectedGroup = "O+" }) {
  const accentColor = selectedGroup.includes("-") ? "#2dd4bf" : "#fb7185";

  const fallback = (
    <div className="h-64 rounded-2xl bg-navy-900 border border-rose-500/30 flex flex-col items-center justify-center">
      <div className="w-24 h-24 rounded-full bg-gradient-to-br from-rose-600 to-rose-900 border-4 border-rose-300/40 flex items-center justify-center text-2xl font-bold text-white shadow-[0_0_30px_rgba(225,29,72,0.45)]">
        {selectedGroup}
      </div>
      <p className="text-xs text-slate-400 mt-3">Erythrocyte (Red Blood Cell) Model</p>
    </div>
  );

  if (reducedMotion) return fallback;

  return (
    <div className="h-64 w-full rounded-2xl overflow-hidden border border-slate-700/60 bg-[#040814]">
      <ThreeSafeCanvas fallback={fallback} camera={{ position: [0, 0, 5.2], fov: 42 }}>
        <ambientLight intensity={0.85} />
        <pointLight position={[3, 3, 4]} intensity={2.2} color="#fb7185" />
        <pointLight position={[-3, -2, 3]} intensity={1.6} color="#2dd4bf" />
        <MainBloodCell reducedMotion={reducedMotion} accentColor={accentColor} />
        <Sparkles count={45} scale={5} size={2} speed={0.4} color={accentColor} />
        <OrbitControls enableZoom={false} enablePan={false} />
      </ThreeSafeCanvas>
    </div>
  );
}
