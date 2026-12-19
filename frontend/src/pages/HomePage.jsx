import { useRef, useEffect } from "react";
import gsap from "gsap";
import { AlertTriangle, Droplets, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext";
import VirtualMedicalCity3D from "../components/three/VirtualMedicalCity3D";

export default function HomePage() {
  const { reducedMotion, setAssistantOpen, t } = useApp();
  const navigate = useNavigate();
  const heroRef = useRef(null);

  useEffect(() => {
    if (reducedMotion || !heroRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from(".gsap-home-item", {
        y: 18,
        opacity: 0,
        duration: 0.7,
        stagger: 0.1,
        ease: "power3.out",
      });
    }, heroRef);
    return () => ctx.revert();
  }, [reducedMotion]);

  function handleBuildingSelect(building) {
    if (building.route === "__assistant__") {
      setAssistantOpen(true);
      return;
    }
    navigate(building.route);
  }

  return (
    <div className="space-y-10">
      {/* 1. Minimal Hero: App Logo + Description + Emergency Help ONLY */}
      <section
        ref={heroRef}
        className="glass-panel p-8 md:p-12 text-center flex flex-col items-center space-y-5"
      >
        <div className="gsap-home-item w-20 h-20 rounded-2xl bg-gradient-to-br from-rose-600 via-rose-700 to-navy-800 border border-rose-400/50 flex items-center justify-center shadow-[0_0_40px_rgba(225,29,72,0.5)]">
          <Droplets size={38} className="text-white" />
        </div>

        <div className="gsap-home-item space-y-2 max-w-2xl">
          <h1 className="font-display text-4xl md:text-5xl font-bold text-white tracking-tight">
            LifeLink <span className="text-rose-500">3D</span>
          </h1>
          <p className="text-xs font-semibold uppercase tracking-widest text-teal-300">
            {t.tagline}
          </p>
          <p className="text-slate-300 text-base md:text-lg pt-2 leading-relaxed">
            An AI-powered 3D virtual medical city that connects people needing blood with
            verified voluntary donors, emergency hospitals, and blood banks in real time.
          </p>
        </div>

        <div className="gsap-home-item pt-2">
          <Link to="/emergency" className="btn btn-primary px-7 py-3.5 text-base">
            <AlertTriangle size={19} /> Emergency Help
          </Link>
        </div>
      </section>

      {/* 2. Signature 3D Virtual Medical City — SOLE Gateway to All Modules */}
      <section id="city-hub" className="space-y-3">
        <div className="text-center space-y-1">
          <span className="badge badge-teal">
            <Sparkles size={12} /> Interactive 3D Portal
          </span>
          <h2 className="text-2xl md:text-3xl font-bold text-white">3D Virtual Medical City</h2>
          <p className="text-sm text-slate-400">
            Enter any module exclusively by clicking its glowing 3D building below.
          </p>
        </div>

        <VirtualMedicalCity3D
          onSelectBuilding={handleBuildingSelect}
          reducedMotion={reducedMotion}
          heightClass="h-[560px]"
        />
      </section>

      {/* 3. About Section Included Directly on Home Page */}
      <section id="about" className="glass-panel p-6 md:p-8 space-y-5">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span className="badge badge-red">About LifeLink 3D</span>
          <h2 className="text-2xl md:text-3xl font-bold text-white">
            One Connection. One Donation. One Life Saved.
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            LifeLink 3D brings together smart AI blood donor matching, an interactive 3D medical
            campus, Tamil &amp; English voice assistance, live OpenStreetMap donor zones, and
            role-based dashboards for Users, Donors, Hospitals, and Administrators.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="glass-card space-y-1.5">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Lock size={16} className="text-teal-400" /> Privacy &amp; Consent First
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Private donor phone numbers and exact home addresses are never exposed publicly.
              Matching uses approximate area zones and consent-based relay notifications.
            </p>
          </div>

          <div className="glass-card space-y-1.5">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <ShieldCheck size={16} className="text-amber-400" /> Fictional Demo &amp; Clinical Safety
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              All sample donors, blood banks, and hospitals shown here are fictional demo records.
              Final transfusion compatibility and donor eligibility must always be verified by
              qualified medical professionals.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
