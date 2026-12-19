import { useApp } from "../context/AppContext";

const BLOOD_CELLS = [
  { top: "10%", left: "6%", size: 84, rot: -18, dur: 19, delay: "0s", opacity: 0.42, blur: 0.5 },
  { top: "22%", left: "86%", size: 102, rot: 22, dur: 24, delay: "-4s", opacity: 0.36, blur: 1 },
  { top: "48%", left: "12%", size: 60, rot: 35, dur: 17, delay: "-7s", opacity: 0.45, blur: 0 },
  { top: "68%", left: "82%", size: 90, rot: -28, dur: 22, delay: "-2s", opacity: 0.38, blur: 0.5 },
  { top: "80%", left: "26%", size: 70, rot: 12, dur: 21, delay: "-9s", opacity: 0.34, blur: 0.5 },
  { top: "36%", left: "72%", size: 52, rot: -14, dur: 16, delay: "-5s", opacity: 0.42, blur: 0 },
  { top: "14%", left: "48%", size: 48, rot: 40, dur: 20, delay: "-11s", opacity: 0.3, blur: 0.5 },
  { top: "60%", left: "54%", size: 64, rot: -32, dur: 23, delay: "-6s", opacity: 0.28, blur: 1 },
  { top: "86%", left: "64%", size: 56, rot: 18, dur: 18, delay: "-3s", opacity: 0.4, blur: 0 },
  { top: "30%", left: "24%", size: 44, rot: -8, dur: 15, delay: "-8s", opacity: 0.38, blur: 0 },
];

export default function BloodBackground() {
  const { reducedMotion } = useApp();

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden"
      style={{ zIndex: 0 }}
    >
      {/* Bright Crimson & Ruby Ambient Plasma Glows */}
      <div
        className="absolute -top-32 -left-24 w-[620px] h-[620px] rounded-full"
        style={{
          background: "radial-gradient(circle, rgba(244,63,94,0.38) 0%, rgba(190,18,60,0.16) 45%, transparent 72%)",
          filter: "blur(32px)",
        }}
      />
      <div
        className="absolute top-1/3 -right-28 w-[580px] h-[580px] rounded-full"
        style={{
          background: "radial-gradient(circle, rgba(225,29,72,0.34) 0%, rgba(136,19,55,0.15) 48%, transparent 74%)",
          filter: "blur(36px)",
        }}
      />
      <div
        className="absolute -bottom-32 left-1/3 w-[680px] h-[460px] rounded-full"
        style={{
          background: "radial-gradient(circle, rgba(244,63,94,0.3) 0%, rgba(15,23,42,0) 70%)",
          filter: "blur(34px)",
        }}
      />

      {/* Floating Pure-SVG Biconcave Red Blood Cells (Zero WebGL overhead) */}
      {BLOOD_CELLS.map((c, idx) => (
        <div
          key={idx}
          className={reducedMotion ? "absolute" : "absolute blood-cell-drift"}
          style={{
            top: c.top,
            left: c.left,
            width: `${c.size}px`,
            height: `${c.size * 0.78}px`,
            opacity: c.opacity,
            filter: c.blur ? `blur(${c.blur}px)` : "none",
            transform: `rotate(${c.rot}deg)`,
            animationDuration: `${c.dur}s`,
            animationDelay: c.delay,
          }}
        >
          <svg viewBox="0 0 120 96" className="w-full h-full">
            <defs>
              <radialGradient id={`rbc-${idx}`} cx="38%" cy="32%" r="65%">
                <stop offset="0%" stopColor="#fb7185" />
                <stop offset="48%" stopColor="#e11d48" />
                <stop offset="82%" stopColor="#881337" />
                <stop offset="100%" stopColor="#4c0519" />
              </radialGradient>
              <radialGradient id={`rbc-dimple-${idx}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#4c0519" stopOpacity="0.92" />
                <stop offset="70%" stopColor="#9f1239" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#e11d48" stopOpacity="0" />
              </radialGradient>
            </defs>
            <ellipse cx="60" cy="48" rx="54" ry="42" fill={`url(#rbc-${idx})`} />
            <ellipse cx="60" cy="48" rx="28" ry="19" fill={`url(#rbc-dimple-${idx})`} />
            <ellipse cx="42" cy="28" rx="16" ry="6" fill="#ffe4e6" opacity="0.28" transform="rotate(-14 42 28)" />
          </svg>
        </div>
      ))}

      {/* Subtle Heartbeat / ECG Pulse Line */}
      <svg
        viewBox="0 0 1440 120"
        preserveAspectRatio="none"
        className={`absolute bottom-14 left-0 w-full h-24 opacity-[0.28] ${reducedMotion ? "" : "ecg-pulse"}`}
      >
        <path
          d="M0,65 L240,65 L270,65 L290,25 L312,102 L334,42 L352,65 L540,65 L760,65 L785,65 L805,20 L828,106 L850,40 L870,65 L1120,65 L1145,65 L1165,28 L1188,100 L1210,44 L1230,65 L1440,65"
          fill="none"
          stroke="#fb7185"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
