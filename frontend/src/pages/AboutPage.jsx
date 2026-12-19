import { Lock, ShieldCheck, Sparkles } from "lucide-react";

export default function AboutPage() {
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="glass-panel p-6 md:p-8 space-y-3">
        <span className="badge badge-teal">About LifeLink 3D</span>
        <h1 className="text-3xl font-bold text-white">One Connection. One Donation. One Life Saved.</h1>
        <p className="text-sm text-slate-300 leading-relaxed">
          LifeLink 3D combines an interactive 3D Virtual Medical City (Three.js / React Three Fiber), AI-assisted
          donor matching, English &amp; Tamil voice assistance, OpenStreetMap geospatial tracking, and role-based
          dashboards for Normal Users, Donors, Hospitals / Blood Banks, and Administrators.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="glass-card space-y-2">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Lock size={17} className="text-teal-400" /> Donor Privacy &amp; Consent First
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            Private donor phone numbers and exact street addresses are never exposed on public finder pages or maps.
            Location pins show approximate area zones, and outreach relies on explicit opt-in consent and relay notifications.
          </p>
        </div>

        <div className="glass-card space-y-2">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <ShieldCheck size={17} className="text-amber-400" /> Fictional Demo Data &amp; Medical Safeguards
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            All sample donor profiles, blood bank stock numbers, and hospitals displayed in demo mode are fictional
            records for demonstration. Transfusion compatibility and eligibility must always be confirmed by licensed
            medical professionals.
          </p>
        </div>
      </div>

      <div className="glass-card flex items-center gap-3 text-xs text-slate-300">
        <Sparkles size={18} className="text-rose-400 shrink-0" />
        <span>
          Architecture: React + Tailwind CSS + Three.js / React Three Fiber + Framer Motion + GSAP + Leaflet frontend
          paired with Python Flask + SQLAlchemy REST APIs (SQLite local demo &amp; PostgreSQL/Supabase-ready).
        </span>
      </div>
    </div>
  );
}
