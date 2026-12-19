import { ArrowRight, Building2, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import VirtualMedicalCity3D, { CITY_BUILDINGS } from "../components/three/VirtualMedicalCity3D";
import { useApp } from "../context/AppContext";

export default function VirtualCityPage() {
  const { reducedMotion, setAssistantOpen } = useApp();
  const navigate = useNavigate();

  function handleSelect(building) {
    if (building.route === "__assistant__") {
      setAssistantOpen(true);
      return;
    }
    navigate(building.route);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="badge badge-teal mb-2">
            <Sparkles size={12} /> Interactive 3D Campus
          </span>
          <h1 className="text-3xl font-bold text-white">LifeLink 3D Virtual Medical City</h1>
          <p className="text-sm text-slate-400 mt-1">
            Orbit, zoom, and click any illuminated district building—or choose a district card directly below.
          </p>
        </div>
        <button type="button" onClick={() => setAssistantOpen(true)} className="btn btn-teal text-xs">
          Launch AI Voice Guide
        </button>
      </div>

      <VirtualMedicalCity3D
        onSelectBuilding={handleSelect}
        reducedMotion={reducedMotion}
        heightClass="h-[540px]"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {CITY_BUILDINGS.map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={() => handleSelect(b)}
            className="glass-card text-left flex flex-col justify-between hover:border-rose-400/60"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <Building2 size={18} style={{ color: b.accent }} />
                <span className="text-[11px] font-mono text-slate-400 uppercase">{b.shape}</span>
              </div>
              <div className="font-bold text-white">{b.name}</div>
              <div className="text-xs text-slate-400 mt-1">{b.subtitle}</div>
            </div>
            <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-teal-300">
              Enter District <ArrowRight size={13} />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
