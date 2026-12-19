import { useApp } from "../context/AppContext";

export default function Footer() {
  const { t } = useApp();

  return (
    <footer className="border-t border-slate-800/80 bg-[#040813]/90 py-6 mt-auto relative z-10">
      <div className="container flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-400">
        <div className="text-center md:text-left">
          <span className="font-display font-bold text-sm text-white">
            LifeLink <span className="text-rose-400">3D</span>
          </span>{" "}
          &bull; <span className="text-teal-300 font-semibold">{t.tagline}</span>
        </div>
        <div className="text-center md:text-right max-w-xl">
          All demo records are fictional. Final transfusion compatibility and donor eligibility must
          always be verified by qualified medical professionals.
        </div>
      </div>
    </footer>
  );
}
