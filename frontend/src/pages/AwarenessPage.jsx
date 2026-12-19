import { useEffect, useState } from "react";
import { CheckCircle2, HelpCircle, ShieldAlert, Sparkles } from "lucide-react";
import { apiRequest, BLOOD_GROUPS } from "../api";
import BloodCellShowcase3D from "../components/three/BloodCellShowcase3D";
import { useApp } from "../context/AppContext";

const DONATION_STEPS = [
  { step: "1. Quick Health Screening", desc: "Check hemoglobin, blood pressure, weight (>= 50 kg), and recent travel/medical history." },
  { step: "2. Sterile Collection (10 min)", desc: "Single-use sterile needle collects ~350–450 ml whole blood under medical supervision." },
  { step: "3. Rest & Refreshment", desc: "Hydrate for 10–15 minutes with juice and snacks before resuming normal activities." },
  { step: "4. Lab Testing & Separation", desc: "Units are screened and separated into Red Cells, Plasma, and Platelets—helping up to 3 lives." },
];

const MYTHS_FACTS = [
  { myth: "Donating blood makes you permanently weak.", fact: "Plasma volume recovers within 24–48 hours and red blood cells replenish within weeks." },
  { myth: "Vegetarians cannot donate blood safely.", fact: "Vegetarians have healthy iron stores through lentils, greens, and fortified grains—screening confirms eligibility." },
  { myth: "You can contract infections from donating.", fact: "Authorized blood centres use brand-new, sterile, single-use disposable kits for every donor." },
];

const FAQS = [
  { q: "How often can a healthy adult donate whole blood?", a: "Typically every 3 months (90 days) for men and 4 months for women, subject to local medical officer clearance." },
  { q: "Who is the universal Red Blood Cell donor?", a: "O- (O-negative) red blood cells lack A, B, and Rh antigens and are vital in trauma emergencies." },
  { q: "Are demo blood banks on LifeLink 3D real hospitals?", a: "In demo mode, records are clearly labelled fictional sample data. Production integration connects authorized facilities." },
];

export default function AwarenessPage() {
  const { reducedMotion } = useApp();
  const [selectedGroup, setSelectedGroup] = useState("O+");
  const [matrix, setMatrix] = useState({});

  useEffect(() => {
    apiRequest("/api/compatibility")
      .then((res) => setMatrix(res.matrix || {}))
      .catch(() => {});
  }, []);

  const info = matrix[selectedGroup];

  return (
    <div className="space-y-8">
      <div>
        <span className="badge badge-amber mb-2">
          <Sparkles size={12} /> Blood Awareness Centre
        </span>
        <h1 className="text-3xl font-bold text-white">Interactive Blood Group &amp; Donation Guide</h1>
        <p className="text-sm text-slate-400 mt-1">
          Inspect a 3D erythrocyte model, compare all 8 ABO/Rh blood groups, learn donation eligibility, and bust myths.
        </p>
      </div>

      {/* 3D RBC + 8 Blood Group Explorer */}
      <section className="glass-panel p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-5">
          <BloodCellShowcase3D reducedMotion={reducedMotion} selectedGroup={selectedGroup} />
        </div>
        <div className="lg:col-span-7 space-y-4">
          <div className="text-xs font-bold uppercase text-teal-300">Select Any of the 8 Blood Groups</div>
          <div className="flex flex-wrap gap-2">
            {BLOOD_GROUPS.map((bg) => (
              <button
                key={bg}
                type="button"
                onClick={() => setSelectedGroup(bg)}
                className={`bg-pill ${selectedGroup === bg ? "active" : ""}`}
              >
                {bg}
              </button>
            ))}
          </div>

          {info && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div className="p-4 rounded-xl bg-navy-950/70 border border-slate-800">
                <div className="text-xs text-slate-400 uppercase font-semibold">Clinical Role</div>
                <div className="text-lg font-bold text-white mt-1">{selectedGroup} — {info.role}</div>
                <div className="text-xs text-teal-300 mt-2">Can Donate RBCs To:</div>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {info.donate_to.map((g) => (
                    <span key={g} className="badge badge-teal">{g}</span>
                  ))}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-navy-950/70 border border-slate-800">
                <div className="text-xs text-rose-300 uppercase font-semibold">Can Safely Receive RBCs From:</div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {info.receive_from.map((g) => (
                    <span key={g} className="badge badge-red">{g}</span>
                  ))}
                </div>
                <p className="text-[11px] text-slate-400 mt-3">
                  Laboratory cross-matching is always mandatory before clinical transfusion.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Donation Process & Eligibility */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card space-y-3">
          <h2 className="text-xl font-bold text-white">Blood Donation Process</h2>
          <div className="space-y-2.5">
            {DONATION_STEPS.map((s) => (
              <div key={s.step} className="p-3 rounded-xl bg-white/5 border border-slate-800">
                <div className="font-bold text-sm text-teal-300">{s.step}</div>
                <div className="text-xs text-slate-300 mt-1">{s.desc}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card space-y-3">
          <h2 className="text-xl font-bold text-white">General Donor Eligibility Checklist</h2>
          <ul className="space-y-2.5 text-sm text-slate-300">
            {[
              "Age between 18 and 65 years with valid photo identification.",
              "Body weight at least 50 kg and feeling completely healthy on donation day.",
              "Hemoglobin level >= 12.5 g/dL verified during pre-donation screening.",
              "No fever, active infection, or recent major surgery/tattoo waiting period.",
              "At least 90 days since your previous whole-blood donation.",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2 size={16} className="text-teal-400 shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Myths vs Facts & FAQs */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card space-y-3">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <ShieldAlert size={18} className="text-rose-400" /> Common Myths vs Facts
          </h2>
          <div className="space-y-3">
            {MYTHS_FACTS.map((m) => (
              <div key={m.myth} className="p-3 rounded-xl bg-white/5 border border-slate-800 text-xs space-y-1">
                <div className="text-rose-300 font-semibold">Myth: {m.myth}</div>
                <div className="text-teal-200">Fact: {m.fact}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card space-y-3">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <HelpCircle size={18} className="text-teal-400" /> Frequently Asked Questions
          </h2>
          <div className="space-y-3">
            {FAQS.map((f) => (
              <div key={f.q} className="p-3 rounded-xl bg-white/5 border border-slate-800 text-xs space-y-1">
                <div className="text-white font-semibold">{f.q}</div>
                <div className="text-slate-300">{f.a}</div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
