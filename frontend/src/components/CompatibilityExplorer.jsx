import { useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Info } from "lucide-react";
import { apiRequest, BLOOD_GROUPS } from "../api";

export default function CompatibilityExplorer({ initialGroup = "O+" }) {
  const [selected, setSelected] = useState(initialGroup);
  const [matrix, setMatrix] = useState(null);

  useEffect(() => {
    setSelected(initialGroup);
  }, [initialGroup]);

  useEffect(() => {
    apiRequest("/api/compatibility")
      .then((res) => setMatrix(res.matrix))
      .catch(() => {});
  }, []);

  const info = matrix?.[selected];

  return (
    <div className="card" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem" }}>
        <div>
          <span className="eyebrow-light">Clinical Reference</span>
          <h3 style={{ marginTop: "0.4rem", marginBottom: "0.15rem" }}>
            ABO / Rh Red-Cell Compatibility Explorer
          </h3>
          <p className="muted small" style={{ margin: 0 }}>
            Inspect safe red-blood-cell donor and recipient pathways for each blood group.
          </p>
        </div>

        <div className="bg-pills">
          {BLOOD_GROUPS.map((bg) => (
            <button
              key={bg}
              type="button"
              className={`bg-pill ${selected === bg ? "active" : ""}`}
              onClick={() => setSelected(bg)}
            >
              {bg}
            </button>
          ))}
        </div>
      </div>

      {info && (
        <div className="grid-2">
          <div style={{ background: "var(--alabaster)", borderRadius: 12, padding: "1rem", border: "1px solid var(--slate-200)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", fontWeight: 700, marginBottom: "0.55rem", color: "var(--crimson-900)" }}>
              <ArrowDownLeft size={17} /> {selected} Patient Can Receive RBCs From
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", marginBottom: "0.6rem" }}>
              {info.receive_from.map((bg) => (
                <span key={bg} className={`badge ${bg === selected ? "badge-red" : "badge-green"}`}>
                  {bg}
                </span>
              ))}
            </div>
            <div className="small muted">{info.role}</div>
          </div>

          <div style={{ background: "var(--alabaster)", borderRadius: 12, padding: "1rem", border: "1px solid var(--slate-200)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", fontWeight: 700, marginBottom: "0.55rem", color: "var(--obsidian)" }}>
              <ArrowUpRight size={17} /> {selected} Donor Can Donate RBCs To
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", marginBottom: "0.6rem" }}>
              {info.donate_to.map((bg) => (
                <span key={bg} className="badge badge-blue">
                  {bg}
                </span>
              ))}
            </div>
            <div className="small muted">
              {info.donate_to.length === 8
                ? "Universal emergency red-cell donor group."
                : `Compatible with ${info.donate_to.length} blood group(s).`}
            </div>
          </div>
        </div>
      )}

      <div className="small muted" style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
        <Info size={14} style={{ flexShrink: 0 }} />
        <span>
          Plasma/platelet compatibility follows inverse rules. Hospital laboratory cross-matching is mandatory before any transfusion.
        </span>
      </div>
    </div>
  );
}
