import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Html, OrbitControls, Sparkles } from "@react-three/drei";
import * as THREE from "three";
import ThreeSafeCanvas from "./ThreeSafeCanvas";

export const CITY_BUILDINGS = [
  {
    id: "donor-centre",
    name: "Donor Centre",
    subtitle: "Find & Match Donors",
    route: "/search",
    position: [-6.4, 0, 2.8],
    labelY: 3.65,
    color: "#14b8a6",
    accent: "#5eead4",
    shape: "helix",
  },
  {
    id: "emergency-hospital",
    name: "Emergency Hospital",
    subtitle: "Urgent Blood Requests",
    route: "/emergency",
    position: [0, 0, -0.4],
    labelY: 4.45,
    color: "#e11d48",
    accent: "#fda4af",
    shape: "hospital",
  },
  {
    id: "blood-bank",
    name: "Blood Bank",
    subtitle: "Cryo Stock & Vaults",
    route: "/search?tab=banks",
    position: [6.4, 0, 2.8],
    labelY: 3.55,
    color: "#3b82f6",
    accent: "#93c5fd",
    shape: "cryo",
  },
  {
    id: "ai-centre",
    name: "AI Centre",
    subtitle: "Tamil + English Voice AI",
    route: "__assistant__",
    position: [-4.4, 0, -5.2],
    labelY: 3.8,
    color: "#8b5cf6",
    accent: "#c4b5fd",
    shape: "neural",
  },
  {
    id: "awareness-centre",
    name: "Awareness Centre",
    subtitle: "8 Blood Groups & 3D RBCs",
    route: "/awareness",
    position: [4.4, 0, -5.2],
    labelY: 3.55,
    color: "#f59e0b",
    accent: "#fde68a",
    shape: "rotunda",
  },
];

/* 1. DONOR CENTRE: Twin Glass Tower + Glowing Floating Blood Drop */
function DonorCentreMesh({ isHovered, reducedMotion }) {
  const dropRef = useRef();
  const pulseRef = useRef();

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (dropRef.current && !reducedMotion) {
      dropRef.current.rotation.y = t * 0.9;
      dropRef.current.position.y = 2.6 + Math.sin(t * 2) * 0.14;
    }
    if (pulseRef.current && !reducedMotion) {
      const s = 1 + Math.sin(t * 2.5) * 0.08;
      pulseRef.current.scale.set(s, s, 1);
    }
  });

  return (
    <group>
      {/* Welcoming Curved Atrium Base */}
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[1.18, 1.32, 0.44, 32]} />
        <meshPhysicalMaterial color="#0b1f2e" emissive="#0f766e" emissiveIntensity={isHovered ? 0.55 : 0.22} metalness={0.65} roughness={0.25} />
      </mesh>
      {/* Twin Teal Glass Towers */}
      <mesh position={[-0.42, 1.2, 0]}>
        <cylinderGeometry args={[0.32, 0.4, 1.7, 20]} />
        <meshPhysicalMaterial color="#0d9488" emissive="#14b8a6" emissiveIntensity={isHovered ? 0.85 : 0.35} transparent opacity={0.86} metalness={0.5} roughness={0.18} clearcoat={0.8} />
      </mesh>
      <mesh position={[0.42, 1.05, 0]}>
        <cylinderGeometry args={[0.28, 0.36, 1.4, 20]} />
        <meshPhysicalMaterial color="#0f766e" emissive="#2dd4bf" emissiveIntensity={isHovered ? 0.75 : 0.3} transparent opacity={0.86} metalness={0.5} roughness={0.2} clearcoat={0.8} />
      </mesh>
      {/* Sky Bridge */}
      <mesh position={[0, 1.25, 0]}>
        <boxGeometry args={[0.85, 0.24, 0.32]} />
        <meshStandardMaterial color="#5eead4" emissive="#14b8a6" emissiveIntensity={0.8} />
      </mesh>
      {/* Heart-Pulse Ring */}
      <mesh ref={pulseRef} position={[0, 2.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.82, 0.035, 12, 48]} />
        <meshBasicMaterial color="#5eead4" transparent opacity={isHovered ? 0.95 : 0.55} />
      </mesh>
      {/* Floating Stylized Blood Drop Emblem */}
      <group ref={dropRef} position={[0, 2.6, 0]}>
        <mesh position={[0, -0.08, 0]}>
          <sphereGeometry args={[0.28, 24, 24]} />
          <meshPhysicalMaterial color="#e11d48" emissive="#be123c" emissiveIntensity={1.1} roughness={0.15} clearcoat={1} />
        </mesh>
        <mesh position={[0, 0.2, 0]}>
          <coneGeometry args={[0.24, 0.42, 24]} />
          <meshPhysicalMaterial color="#e11d48" emissive="#be123c" emissiveIntensity={1.1} roughness={0.15} clearcoat={1} />
        </mesh>
      </group>
    </group>
  );
}

/* 2. EMERGENCY HOSPITAL: Tiered Trauma Wings + Glowing 3D Medical Cross + Helipad */
function EmergencyHospitalMesh({ isHovered, reducedMotion }) {
  const beaconRef = useRef();

  useFrame((state) => {
    if (beaconRef.current && !reducedMotion) {
      const pulse = 0.7 + Math.abs(Math.sin(state.clock.getElapsedTime() * 4)) * 1.4;
      beaconRef.current.emissiveIntensity = pulse;
    }
  });

  return (
    <group>
      {/* Main Wide Trauma Podium */}
      <mesh position={[0, 0.42, 0]}>
        <boxGeometry args={[2.3, 0.84, 1.45]} />
        <meshPhysicalMaterial color="#0f172a" emissive="#881337" emissiveIntensity={isHovered ? 0.5 : 0.22} metalness={0.72} roughness={0.22} />
      </mesh>
      {/* Side Emergency Wings */}
      <mesh position={[-1.02, 1.0, 0]}>
        <boxGeometry args={[0.52, 1.5, 1.1]} />
        <meshPhysicalMaterial color="#1e1b2e" emissive="#be123c" emissiveIntensity={isHovered ? 0.55 : 0.2} metalness={0.7} roughness={0.25} />
      </mesh>
      <mesh position={[1.02, 1.0, 0]}>
        <boxGeometry args={[0.52, 1.5, 1.1]} />
        <meshPhysicalMaterial color="#1e1b2e" emissive="#be123c" emissiveIntensity={isHovered ? 0.55 : 0.2} metalness={0.7} roughness={0.25} />
      </mesh>
      {/* Central High-Rise Medical Tower */}
      <mesh position={[0, 1.75, 0]}>
        <boxGeometry args={[1.38, 2.5, 1.18]} />
        <meshPhysicalMaterial color="#0b1120" emissive="#e11d48" emissiveIntensity={isHovered ? 0.55 : 0.24} metalness={0.78} roughness={0.18} clearcoat={0.7} />
      </mesh>
      {/* Glowing Window Floor Strips */}
      {[1.1, 1.55, 2.0, 2.45].map((y) => (
        <mesh key={y} position={[0, y, 0.6]}>
          <boxGeometry args={[1.22, 0.08, 0.03]} />
          <meshBasicMaterial color="#fda4af" transparent opacity={isHovered ? 0.95 : 0.6} />
        </mesh>
      ))}
      {/* Rooftop Helipad Deck */}
      <mesh position={[0, 3.04, 0]}>
        <cylinderGeometry args={[0.68, 0.72, 0.08, 32]} />
        <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh position={[0, 3.09, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.46, 0.55, 32]} />
        <meshBasicMaterial color="#fda4af" />
      </mesh>
      {/* Rooftop Glowing 3D Medical Cross (+) */}
      <group position={[0, 3.5, 0]}>
        <mesh>
          <boxGeometry args={[0.24, 0.72, 0.16]} />
          <meshStandardMaterial ref={beaconRef} color="#ff2a5f" emissive="#e11d48" emissiveIntensity={1.6} />
        </mesh>
        <mesh>
          <boxGeometry args={[0.72, 0.24, 0.16]} />
          <meshStandardMaterial color="#ff2a5f" emissive="#e11d48" emissiveIntensity={1.6} />
        </mesh>
      </group>
      {/* Front Facade Medical Cross */}
      <group position={[0, 2.25, 0.64]} scale={0.58}>
        <mesh>
          <boxGeometry args={[0.24, 0.72, 0.08]} />
          <meshBasicMaterial color="#ffe4e6" />
        </mesh>
        <mesh>
          <boxGeometry args={[0.72, 0.24, 0.08]} />
          <meshBasicMaterial color="#ffe4e6" />
        </mesh>
      </group>
    </group>
  );
}

/* 3. BLOOD BANK: Triple Cryo-Vault Storage Cylinders with Fluid Glow Rings */
function BloodBankMesh({ isHovered, reducedMotion }) {
  const ringRef = useRef();
  const tanks = [
    { pos: [-0.52, 0, 0.22], h: 2.1 },
    { pos: [0.52, 0, 0.22], h: 1.85 },
    { pos: [0, 0, -0.45], h: 2.45 },
  ];

  useFrame((state) => {
    if (ringRef.current && !reducedMotion) {
      ringRef.current.rotation.z = state.clock.getElapsedTime() * 0.7;
    }
  });

  return (
    <group>
      {/* Reinforced Vault Platform */}
      <mesh position={[0, 0.16, 0]}>
        <boxGeometry args={[2.1, 0.32, 1.85]} />
        <meshPhysicalMaterial color="#0b162d" emissive="#1d4ed8" emissiveIntensity={isHovered ? 0.5 : 0.2} metalness={0.8} roughness={0.28} />
      </mesh>
      {/* Cryogenic Tanks */}
      {tanks.map((tk, i) => (
        <group key={i} position={tk.pos}>
          {/* Metallic Outer Cylinder */}
          <mesh position={[0, tk.h / 2 + 0.32, 0]}>
            <cylinderGeometry args={[0.38, 0.42, tk.h, 24]} />
            <meshPhysicalMaterial color="#0f2547" emissive="#2563eb" emissiveIntensity={isHovered ? 0.65 : 0.28} metalness={0.78} roughness={0.2} clearcoat={0.9} />
          </mesh>
          {/* Glowing Red Plasma/Blood Level Band */}
          <mesh position={[0, tk.h * 0.5 + 0.28, 0]}>
            <cylinderGeometry args={[0.4, 0.41, 0.24, 24]} />
            <meshStandardMaterial color="#fb7185" emissive="#e11d48" emissiveIntensity={isHovered ? 1.4 : 0.85} />
          </mesh>
          {/* Top Cryo Cap */}
          <mesh position={[0, tk.h + 0.38, 0]}>
            <sphereGeometry args={[0.36, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#93c5fd" emissive="#3b82f6" emissiveIntensity={0.6} metalness={0.6} roughness={0.2} />
          </mesh>
        </group>
      ))}
      {/* Overhead Containment Ring */}
      <mesh ref={ringRef} position={[0, 1.9, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.02, 0.04, 12, 48]} />
        <meshBasicMaterial color="#60a5fa" transparent opacity={isHovered ? 0.95 : 0.55} />
      </mesh>
    </group>
  );
}

/* 4. AI CENTRE: Geodesic Neural Core Dome + Orbiting Gyro Rings */
function AICentreMesh({ isHovered, reducedMotion }) {
  const coreRef = useRef();
  const gyro1 = useRef();
  const gyro2 = useRef();

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (coreRef.current && !reducedMotion) {
      coreRef.current.rotation.y = t * 0.8;
      coreRef.current.rotation.x = t * 0.4;
    }
    if (gyro1.current && !reducedMotion) {
      gyro1.current.rotation.z = t * 0.9;
      gyro1.current.rotation.x = Math.PI / 3;
    }
    if (gyro2.current && !reducedMotion) {
      gyro2.current.rotation.z = -t * 0.7;
      gyro2.current.rotation.y = Math.PI / 4;
    }
  });

  return (
    <group>
      {/* Octagonal Tech Pedestal */}
      <mesh position={[0, 0.45, 0]}>
        <cylinderGeometry args={[1.0, 1.18, 0.9, 8]} />
        <meshPhysicalMaterial color="#130f2e" emissive="#6d28d9" emissiveIntensity={isHovered ? 0.65 : 0.25} metalness={0.78} roughness={0.22} />
      </mesh>
      {/* Outer Translucent Neural Shell */}
      <mesh position={[0, 1.55, 0]}>
        <sphereGeometry args={[0.88, 20, 20]} />
        <meshPhysicalMaterial color="#7c3aed" emissive="#8b5cf6" emissiveIntensity={isHovered ? 0.5 : 0.25} transparent opacity={0.28} wireframe />
      </mesh>
      {/* Glowing AI Brain Core */}
      <mesh ref={coreRef} position={[0, 1.55, 0]}>
        <icosahedronGeometry args={[0.48, 1]} />
        <meshStandardMaterial color="#c4b5fd" emissive="#8b5cf6" emissiveIntensity={isHovered ? 1.8 : 1.1} />
      </mesh>
      {/* Gyroscopic Orbit Rings */}
      <mesh ref={gyro1} position={[0, 1.55, 0]}>
        <torusGeometry args={[1.1, 0.03, 12, 48]} />
        <meshBasicMaterial color="#2dd4bf" transparent opacity={0.8} />
      </mesh>
      <mesh ref={gyro2} position={[0, 1.55, 0]}>
        <torusGeometry args={[1.22, 0.025, 12, 48]} />
        <meshBasicMaterial color="#c4b5fd" transparent opacity={0.7} />
      </mesh>
      {/* Antenna Spires */}
      {[[-0.85, 0], [0.85, 0]].map(([x, z], i) => (
        <mesh key={i} position={[x, 1.35, z]}>
          <cylinderGeometry args={[0.03, 0.06, 1.2, 8]} />
          <meshStandardMaterial color="#a78bfa" emissive="#7c3aed" emissiveIntensity={1} />
        </mesh>
      ))}
    </group>
  );
}

/* 5. AWARENESS CENTRE: Golden Rotunda Observatory + Large Floating 3D Red Blood Cell */
function AwarenessCentreMesh({ isHovered, reducedMotion }) {
  const rbcRef = useRef();
  const rbcGeo = useMemo(() => {
    const g = new THREE.TorusGeometry(0.46, 0.22, 18, 36);
    g.scale(1, 1, 0.44);
    return g;
  }, []);

  useEffect(() => {
    return () => {
      rbcGeo.dispose();
    };
  }, [rbcGeo]);

  useFrame((state) => {
    if (rbcRef.current && !reducedMotion) {
      const t = state.clock.getElapsedTime();
      rbcRef.current.rotation.y = t * 0.7;
      rbcRef.current.rotation.x = Math.sin(t * 0.9) * 0.35;
      rbcRef.current.position.y = 2.25 + Math.sin(t * 1.6) * 0.14;
    }
  });

  const pillarAngles = [0, 1, 2, 3, 4, 5].map((i) => (i * Math.PI * 2) / 6);

  return (
    <group>
      {/* Stepped Circular Amphitheater */}
      <mesh position={[0, 0.15, 0]}>
        <cylinderGeometry args={[1.18, 1.32, 0.3, 32]} />
        <meshStandardMaterial color="#271c0a" emissive="#b45309" emissiveIntensity={isHovered ? 0.5 : 0.2} metalness={0.5} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.38, 0]}>
        <cylinderGeometry args={[0.98, 1.06, 0.18, 32]} />
        <meshStandardMaterial color="#451a03" emissive="#d97706" emissiveIntensity={0.35} />
      </mesh>
      {/* Golden Colonnade Pillars */}
      {pillarAngles.map((ang, i) => (
        <mesh key={i} position={[Math.cos(ang) * 0.82, 0.98, Math.sin(ang) * 0.82]}>
          <cylinderGeometry args={[0.065, 0.08, 1.12, 12]} />
          <meshStandardMaterial color="#fcd34d" emissive="#f59e0b" emissiveIntensity={isHovered ? 0.9 : 0.45} metalness={0.7} roughness={0.25} />
        </mesh>
      ))}
      {/* Open Observatory Halo Ring */}
      <mesh position={[0, 1.56, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.88, 0.08, 14, 48]} />
        <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={isHovered ? 1.1 : 0.55} metalness={0.7} roughness={0.22} />
      </mesh>
      {/* Giant Floating 3D Red Blood Cell Exhibit */}
      <group ref={rbcRef} position={[0, 2.25, 0]}>
        <mesh geometry={rbcGeo}>
          <meshPhysicalMaterial color="#e11d48" emissive="#9f1239" emissiveIntensity={0.85} roughness={0.22} clearcoat={0.9} />
        </mesh>
        <mesh scale={[0.55, 0.55, 0.16]}>
          <sphereGeometry args={[0.45, 16, 16]} />
          <meshStandardMaterial color="#9f1239" emissive="#4c0519" emissiveIntensity={0.6} />
        </mesh>
      </group>
    </group>
  );
}

function FloatingAmbientRBC({ position, offset }) {
  const ref = useRef();
  const geo = useMemo(() => {
    const g = new THREE.TorusGeometry(0.16, 0.08, 12, 24);
    g.scale(1, 1, 0.44);
    return g;
  }, []);

  useEffect(() => {
    return () => {
      geo.dispose();
    };
  }, [geo]);

  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.getElapsedTime() + offset;
    ref.current.position.y = position[1] + Math.sin(t * 1.1) * 0.28;
    ref.current.rotation.x = t * 0.65;
    ref.current.rotation.y = t * 0.5;
  });

  return (
    <mesh ref={ref} geometry={geo} position={position}>
      <meshStandardMaterial color="#e11d48" emissive="#881337" emissiveIntensity={0.9} roughness={0.28} />
    </mesh>
  );
}

function CityBuilding({ building, onSelect, hoveredId, setHoveredId, reducedMotion }) {
  const groupRef = useRef();
  const isHovered = hoveredId === building.id;

  useFrame(() => {
    if (groupRef.current && !reducedMotion) {
      const targetY = isHovered ? 0.24 : 0;
      groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, targetY, 0.12);
    }
  });

  return (
    <group
      ref={groupRef}
      position={building.position}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(building);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHoveredId(building.id);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHoveredId(null);
        document.body.style.cursor = "auto";
      }}
    >
      {/* Glowing District Pad */}
      <mesh position={[0, 0.03, 0]}>
        <cylinderGeometry args={[1.38, 1.48, 0.06, 40]} />
        <meshStandardMaterial
          color={building.color}
          emissive={building.color}
          emissiveIntensity={isHovered ? 1.35 : 0.4}
          transparent
          opacity={0.78}
        />
      </mesh>

      {/* Distinct Module Architecture */}
      {building.shape === "helix" && <DonorCentreMesh isHovered={isHovered} reducedMotion={reducedMotion} />}
      {building.shape === "hospital" && <EmergencyHospitalMesh isHovered={isHovered} reducedMotion={reducedMotion} />}
      {building.shape === "cryo" && <BloodBankMesh isHovered={isHovered} reducedMotion={reducedMotion} />}
      {building.shape === "neural" && <AICentreMesh isHovered={isHovered} reducedMotion={reducedMotion} />}
      {building.shape === "rotunda" && <AwarenessCentreMesh isHovered={isHovered} reducedMotion={reducedMotion} />}

      {/* Clickable Floating Plaque */}
      <Html position={[0, building.labelY, 0]} center distanceFactor={11}>
        <button
          type="button"
          onClick={() => onSelect(building)}
          className={`px-3 py-1.5 rounded-xl border text-left transition-all whitespace-nowrap backdrop-blur-md ${isHovered
              ? "bg-slate-950/95 scale-105 shadow-[0_0_24px_rgba(225,29,72,0.55)]"
              : "bg-slate-950/85"
            }`}
          style={{ borderColor: isHovered ? building.accent : "rgba(148,163,184,0.45)" }}
        >
          <div className="text-[11px] font-bold text-white leading-tight">{building.name}</div>
          <div className="text-[9.5px] leading-tight" style={{ color: building.accent }}>
            {building.subtitle}
          </div>
        </button>
      </Html>
    </group>
  );
}

function RadiatingRoads() {
  return (
    <group position={[0, 0.015, 0]}>
      {/* Central Glowing Plaza Ring around Emergency Hospital */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -0.4]}>
        <ringGeometry args={[2.35, 2.55, 64]} />
        <meshBasicMaterial color="#e11d48" transparent opacity={0.6} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, -0.4]}>
        <ringGeometry args={[5.8, 5.95, 64]} />
        <meshBasicMaterial color="#14b8a6" transparent opacity={0.3} />
      </mesh>

      {/* Spacious Neon Connector Paths to each building */}
      {[
        { pos: [-3.2, 0, 1.2], rot: -0.46, len: 7.0, color: "#14b8a6" },
        { pos: [3.2, 0, 1.2], rot: 0.46, len: 7.0, color: "#3b82f6" },
        { pos: [-2.2, 0, -2.8], rot: 0.82, len: 6.5, color: "#8b5cf6" },
        { pos: [2.2, 0, -2.8], rot: -0.82, len: 6.5, color: "#f59e0b" },
      ].map((r, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, r.rot]} position={r.pos}>
          <planeGeometry args={[r.len, 0.16]} />
          <meshBasicMaterial color={r.color} transparent opacity={0.55} />
        </mesh>
      ))}
    </group>
  );
}

export default function VirtualMedicalCity3D({ onSelectBuilding, reducedMotion = false, heightClass = "h-[520px]" }) {
  const [hoveredId, setHoveredId] = useState(null);

  useEffect(() => {
    return () => {
      document.body.style.cursor = "auto";
    };
  }, []);

  const ambientCells = useMemo(
    () => [
      { pos: [-5.1, 3.3, -1.4], offset: 0.4 },
      { pos: [5.0, 3.5, -1.1], offset: 1.8 },
      { pos: [-1.7, 4.2, 2.5], offset: 2.9 },
      { pos: [1.8, 4.0, -4.6], offset: 4.1 },
    ],
    []
  );

  // Fallback used ONLY when WebGL is unsupported or Lite Mode is toggled ON
  const fallback = (
    <div className="p-6 rounded-2xl bg-navy-900/90 border border-slate-700/60 space-y-3">
      <div className="text-xs text-teal-300 font-semibold uppercase">
        3D City Lite Mode (WebGL disabled or Lite Mode enabled)
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {CITY_BUILDINGS.map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={() => onSelectBuilding(b)}
            className="glass-card text-left hover:border-rose-500/60"
            style={{ borderColor: `${b.color}66` }}
          >
            <div className="text-sm font-bold text-white">{b.name}</div>
            <div className="text-xs mt-1" style={{ color: b.accent }}>{b.subtitle}</div>
          </button>
        ))}
      </div>
    </div>
  );

  if (reducedMotion) {
    return fallback;
  }

  return (
    <div
      className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border border-rose-400/35 bg-[#0b142c] shadow-[0_0_40px_rgba(225,29,72,0.18)]`}
      style={{ minHeight: "520px", height: "560px" }}
    >
      <ThreeSafeCanvas fallback={fallback} camera={{ position: [0, 7.6, 14.8], fov: 44 }}>
        <fog attach="fog" args={["#0b142c", 18, 42]} />
        <ambientLight intensity={1.45} />
        <directionalLight position={[9, 13, 9]} intensity={2.2} color="#ffffff" />
        <pointLight position={[0, 5, 0]} intensity={3.5} color="#fb7185" />
        <pointLight position={[-7, 3.5, 3]} intensity={2.6} color="#2dd4bf" />
        <pointLight position={[7, 3.5, 3]} intensity={2.4} color="#60a5fa" />

        {/* Futuristic Medical Grid Ground */}
        <gridHelper args={[36, 36, "#38bdf8", "#1e293b"]} position={[0, 0, 0]} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
          <planeGeometry args={[40, 40]} />
          <meshStandardMaterial color="#0e1a36" roughness={0.8} metalness={0.2} />
        </mesh>

        <RadiatingRoads />

        {CITY_BUILDINGS.map((b) => (
          <CityBuilding
            key={b.id}
            building={b}
            onSelect={onSelectBuilding}
            hoveredId={hoveredId}
            setHoveredId={setHoveredId}
            reducedMotion={reducedMotion}
          />
        ))}

        {ambientCells.map((c, idx) => (
          <FloatingAmbientRBC key={idx} position={c.pos} offset={c.offset} />
        ))}

        <Sparkles count={95} scale={[14, 7, 12]} size={2.2} speed={0.4} color="#2dd4bf" opacity={0.55} />

        <OrbitControls
          enablePan={true}
          enableZoom={true}
          minDistance={6.5}
          maxDistance={22}
          maxPolarAngle={Math.PI / 2.2}
          minPolarAngle={Math.PI / 6}
        />
      </ThreeSafeCanvas>

      <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-2">
        <span className="badge badge-teal backdrop-blur-md">Drag to Orbit • Scroll to Zoom • Click Any Building to Enter</span>
      </div>
    </div>
  );
}
