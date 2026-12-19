import { AlertTriangle, ArrowRight, Building2, HeartPulse, Mic, Search, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { useApp } from "../context/AppContext";

export default function ServicesPage() {
  const { setAssistantOpen } = useApp();

  const services = [
    {
      icon: Search,
      title: "Smart AI Blood Donor Finder",
      desc: "Filter consented donors by blood group, city, area, search radius, and live availability—with AI priority scoring and Leaflet map pins.",
      to: "/search",
      cta: "Open Donor Finder",
    },
    {
      icon: AlertTriangle,
      title: "Emergency Blood Request & Tracker",
      desc: "Submit urgent hospital requests, notify compatible donors automatically, and monitor status from Pending to Completed.",
      to: "/emergency",
      cta: "Create Request",
    },
    {
      icon: Building2,
      title: "Hospital & Blood Bank Integration",
      desc: "Verified facilities update blood group-wise inventory with full audit history and coordinate incoming emergency requests.",
      to: "/dashboard/hospital",
      cta: "Facility Portal",
    },
    {
      icon: HeartPulse,
      title: "Blood Awareness & 3D RBC Lab",
      desc: "Explore all 8 blood groups with an interactive 3D erythrocyte model, donation steps, eligibility checks, and myth-busters.",
      to: "/awareness",
      cta: "Visit Awareness Centre",
    },
    {
      icon: Mic,
      title: "Tamil & English AI Voice Assistant",
      desc: "Speak or type queries in English or Tamil to find donors, navigate the 3D Virtual Medical City, or learn compatibility.",
      action: () => setAssistantOpen(true),
      cta: "Launch Voice AI",
    },
    {
      icon: ShieldCheck,
      title: "Donation Camps & Admin Governance",
      desc: "View upcoming community blood drives, report issues, and verify hospitals and donors through the Admin Command Center.",
      to: "/camps",
      cta: "View Donation Camps",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="glass-panel p-6">
        <span className="badge badge-teal mb-2">Platform Capabilities</span>
        <h1 className="text-3xl font-bold text-white">LifeLink 3D Services</h1>
        <p className="text-sm text-slate-400 mt-1">
          All interactive modules are connected to live role-based APIs and mirrored inside the 3D Virtual Medical City.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {services.map((s) => (
          <div key={s.title} className="glass-card flex flex-col justify-between space-y-4">
            <div>
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-400/30 flex items-center justify-center mb-3">
                <s.icon size={19} className="text-rose-400" />
              </div>
              <h2 className="text-lg font-bold text-white">{s.title}</h2>
              <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{s.desc}</p>
            </div>
            {s.to ? (
              <Link to={s.to} className="btn btn-ghost text-xs justify-between">
                {s.cta} <ArrowRight size={14} />
              </Link>
            ) : (
              <button type="button" onClick={s.action} className="btn btn-teal text-xs justify-between">
                {s.cta} <ArrowRight size={14} />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
