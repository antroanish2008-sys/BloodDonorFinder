import { useEffect, useState } from "react";
import { Activity, CheckCircle2, Search, Share2 } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { apiRequest, formatTimestamp } from "../api";

const PIPELINE = ["Pending", "Matching", "Donor Accepted", "Hospital Confirmation", "Completed"];

export default function TrackRequestPage() {
  const { requestId: paramId } = useParams();
  const navigate = useNavigate();
  const [inputId, setInputId] = useState(paramId || "REQ-DEMO-3D01");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function fetchStatus(idToLoad) {
    const clean = (idToLoad || inputId).trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setError("");
    try {
      const res = await apiRequest(`/api/requests/${clean}`);
      setData(res);
    } catch (err) {
      setData(null);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchStatus(paramId || "REQ-DEMO-3D01");
  }, [paramId]);

  const req = data?.request;
  const shareUrl = typeof window !== "undefined" && req ? `${window.location.origin}/track/${req.request_id}` : "";
  const whatsappUrl = req
    ? `https://wa.me/?text=${encodeURIComponent(
        `Urgent Blood Request (${req.blood_group}, ${req.units} unit(s)) at ${req.hospital}, ${req.location}. Track on LifeLink 3D: ${shareUrl}`
      )}`
    : "#";

  const statusNormalized =
    req?.status === "Submitted"
      ? "Pending"
      : req?.status === "Fulfilled" || req?.status === "Closed"
      ? "Completed"
      : req?.status;

  const currentIdx = Math.max(0, PIPELINE.indexOf(statusNormalized));

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="glass-panel p-6">
        <span className="badge badge-teal mb-2">Live Request Telemetry</span>
        <h1 className="text-2xl font-bold text-white mb-3">Track Emergency Blood Request</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigate(`/track/${inputId.trim().toUpperCase()}`);
          }}
          className="flex gap-2.5 flex-wrap"
        >
          <input
            className="input-dark flex-1 mono"
            value={inputId}
            onChange={(e) => setInputId(e.target.value)}
            placeholder="Enter Request ID (e.g. REQ-DEMO-3D01)"
          />
          <button type="submit" disabled={loading} className="btn btn-primary">
            <Search size={16} /> {loading ? "Loading..." : "Track"}
          </button>
        </form>
      </div>

      {error && <div className="p-4 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-sm">{error}</div>}

      {req && (
        <div className="glass-card space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="mono text-sm text-teal-300 font-bold">{req.request_id}</div>
              <h2 className="text-xl font-bold text-white mt-0.5">
                {req.blood_group} &bull; {req.units} unit(s) at {req.hospital}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {req.location} &bull; Updated {formatTimestamp(req.updated_at)}
              </p>
            </div>
            <span className={`badge ${req.status === "Cancelled" ? "badge-red" : "badge-teal"}`}>
              <Activity size={12} /> {req.status}
            </span>
          </div>

          {/* Pipeline */}
          {req.status !== "Cancelled" && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {PIPELINE.map((step, idx) => {
                const done = idx <= currentIdx;
                return (
                  <div
                    key={step}
                    className={`p-2.5 rounded-xl border text-xs ${
                      done
                        ? "bg-teal-500/15 border-teal-400/50 text-teal-200"
                        : "bg-white/5 border-slate-800 text-slate-500"
                    }`}
                  >
                    <CheckCircle2 size={14} className={done ? "text-teal-300 mb-1" : "text-slate-600 mb-1"} />
                    <div className="font-semibold leading-tight">{step}</div>
                  </div>
                );
              })}
            </div>
          )}

          {data.donor_chain?.stages?.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase text-slate-400">Consented Backup Donor Chain</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {data.donor_chain.stages.map((st) => (
                  <div key={st.stage} className="p-3 rounded-xl bg-navy-950/70 border border-slate-800 text-xs">
                    <div className="font-bold text-white">Stage {st.stage}</div>
                    <div className="text-slate-400 mt-1">
                      Notified: {st.notified} • Accepted: {st.accepted} • Pending: {st.pending}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-800">
            <a href={whatsappUrl} target="_blank" rel="noreferrer" className="btn btn-teal text-xs">
              <Share2 size={14} /> Share via WhatsApp
            </a>
            <span className="text-xs text-slate-400 self-center">{data.clinical_notice}</span>
          </div>
        </div>
      )}
    </div>
  );
}
