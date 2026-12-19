import { useEffect, useState } from "react";
import { Building2, CheckCircle2, ClipboardList, Droplets, History } from "lucide-react";
import { Link } from "react-router-dom";
import { apiRequest, formatTimestamp } from "../api";

export default function HospitalDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [unitDrafts, setUnitDrafts] = useState({});
  const [msg, setMsg] = useState("");

  async function load() {
    try {
      const res = await apiRequest("/api/hospital/dashboard", { auth: true });
      setData(res);
      const drafts = {};
      (res.stocks || []).forEach((s) => {
        drafts[s.blood_group] = s.units;
      });
      setUnitDrafts(drafts);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function saveStock(bloodGroup) {
    setMsg("");
    try {
      await apiRequest("/api/hospital/inventory", {
        method: "PUT",
        auth: true,
        body: JSON.stringify({ blood_group: bloodGroup, units: Number(unitDrafts[bloodGroup] || 0) }),
      });
      setMsg(`Updated ${bloodGroup} stock.`);
      load();
    } catch (err) {
      setMsg(err.message);
    }
  }

  async function updateReqStatus(reqId, status) {
    setMsg("");
    try {
      await apiRequest(`/api/hospital/requests/${reqId}`, {
        method: "PATCH",
        auth: true,
        body: JSON.stringify({ status }),
      });
      setMsg(`Updated request ${reqId} to ${status}.`);
      load();
    } catch (err) {
      setMsg(err.message);
    }
  }

  if (error) {
    return (
      <div className="glass-card max-w-lg mx-auto text-center space-y-3">
        <p className="text-rose-300 text-sm">{error}</p>
        <Link to="/login" className="btn btn-primary text-xs">Sign In as Hospital / Blood Bank</Link>
      </div>
    );
  }

  const hosp = data?.hospital;

  return (
    <div className="space-y-6">
      <div className="glass-panel p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="badge badge-teal mb-2">
            <Building2 size={12} /> {hosp?.facility_type || "Hospital / Blood Bank"} Portal
          </span>
          <h1 className="text-2xl md:text-3xl font-bold text-white">{hosp?.name || "Facility Dashboard"}</h1>
          <p className="text-sm text-slate-400">
            {hosp?.address}, {hosp?.city} &bull; License: <span className="mono">{hosp?.license_no}</span>
          </p>
        </div>
        <span className={`badge ${hosp?.is_verified ? "badge-teal" : "badge-amber"}`}>
          <CheckCircle2 size={13} /> {hosp?.is_verified ? "Verified Facility (Demo)" : "Verification Pending"}
        </span>
      </div>

      {msg && <div className="p-3 rounded-xl bg-teal-950/50 border border-teal-400/40 text-teal-200 text-sm">{msg}</div>}

      {/* Blood Group Inventory */}
      <div className="glass-card space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Droplets size={18} className="text-rose-400" /> Blood Group-Wise Stock Inventory
          </h2>
          <span className="text-xs text-slate-400">Only authorized facility accounts may update this stock</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(data?.stocks || []).map((s) => (
            <div key={s.blood_group} className="p-3.5 rounded-xl bg-navy-950/75 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-rose-300 text-base">{s.blood_group}</span>
                <span className="text-[11px] text-slate-400">{s.is_sample ? "Demo" : "Live"}</span>
              </div>
              <input
                type="number"
                min="0"
                max="500"
                className="input-dark py-1.5 text-sm"
                value={unitDrafts[s.blood_group] ?? s.units}
                onChange={(e) => setUnitDrafts({ ...unitDrafts, [s.blood_group]: e.target.value })}
              />
              <button type="button" onClick={() => saveStock(s.blood_group)} className="btn btn-teal text-xs w-full py-1.5">
                Update Units
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Emergency Request Coordination */}
        <div className="lg:col-span-7 glass-card space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <ClipboardList size={18} className="text-teal-400" /> Emergency Request Coordination
          </h2>
          <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
            {(data?.requests || []).map((r) => (
              <div key={r.request_id} className="p-3.5 rounded-xl bg-navy-950/75 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="mono text-xs text-teal-300 font-bold">{r.request_id}</span>
                    <div className="text-sm font-bold text-white">
                      {r.blood_group} ({r.units}u) — {r.hospital}
                    </div>
                    <div className="text-xs text-slate-400">{r.location} &bull; Status: {r.status}</div>
                  </div>
                  <Link to={`/track/${r.request_id}`} className="btn btn-ghost text-[11px] py-1 px-2">Track</Link>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {["Matching", "Hospital Confirmation", "Completed", "Cancelled"].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => updateReqStatus(r.request_id, st)}
                      className="text-[11px] px-2.5 py-1 rounded-lg bg-white/5 hover:bg-teal-600/30 border border-slate-700 text-slate-200"
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Inventory Audit History */}
        <div className="lg:col-span-5 glass-card space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <History size={18} className="text-amber-400" /> Inventory Update History
          </h2>
          <div className="space-y-2 max-h-[420px] overflow-y-auto">
            {(data?.inventory_history || []).map((h) => (
              <div key={h.history_id} className="p-3 rounded-xl bg-navy-950/75 border border-slate-800 text-xs">
                <div className="flex justify-between font-bold text-white">
                  <span>{h.blood_group}: {h.previous_units} &rarr; {h.new_units} units</span>
                  <span className="text-teal-300">{h.updated_by}</span>
                </div>
                <div className="text-slate-400 mt-0.5">{formatTimestamp(h.created_at)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
