import { useEffect, useState } from "react";
import { AlertTriangle, BarChart3, CheckCircle2, Lock, Shield, Users, XCircle } from "lucide-react";
import { apiRequest, getAdminToken, setAdminToken } from "../api";

export default function AdminPage() {
  const [token, setToken] = useState(getAdminToken());
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("LifeLink@Admin2026");
  const [error, setError] = useState("");
  const [tab, setTab] = useState("analytics");

  const [overview, setOverview] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [requests, setRequests] = useState([]);
  const [donors, setDonors] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [users, setUsers] = useState([]);
  const [complaints, setComplaints] = useState([]);

  async function loadAll() {
    try {
      const [ov, an, rq, dn, hs, us, cp] = await Promise.all([
        apiRequest("/api/admin/dashboard", { admin: true }),
        apiRequest("/api/admin/analytics", { admin: true }),
        apiRequest("/api/admin/requests", { admin: true }),
        apiRequest("/api/admin/donors", { admin: true }),
        apiRequest("/api/admin/hospitals", { admin: true }),
        apiRequest("/api/admin/users", { admin: true }),
        apiRequest("/api/admin/complaints", { admin: true }),
      ]);
      setOverview(ov);
      setAnalytics(an);
      setRequests(rq.requests || []);
      setDonors(dn.donors || []);
      setHospitals(hs.hospitals || []);
      setUsers(us.users || []);
      setComplaints(cp.complaints || []);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        setAdminToken("");
        setToken("");
      }
      setError(err.message);
    }
  }

  useEffect(() => {
    if (token) loadAll();
  }, [token]);

  async function handleAdminLogin(e) {
    e.preventDefault();
    setError("");
    try {
      const res = await apiRequest("/api/admin/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      setAdminToken(res.token);
      setToken(res.token);
    } catch (err) {
      setError(err.message);
    }
  }

  async function verifyEntity(targetType, targetId, status) {
    await apiRequest("/api/admin/verify", {
      method: "POST",
      admin: true,
      body: JSON.stringify({ target_type: targetType, target_id: targetId, status }),
    });
    loadAll();
  }

  async function updateComplaint(id, status) {
    await apiRequest(`/api/admin/complaints/${id}`, {
      method: "PATCH",
      admin: true,
      body: JSON.stringify({ status }),
    });
    loadAll();
  }

  async function updateRequest(id, status) {
    await apiRequest(`/api/admin/requests/${id}`, {
      method: "PATCH",
      admin: true,
      body: JSON.stringify({ status }),
    });
    loadAll();
  }

  if (!token) {
    return (
      <div className="max-w-md mx-auto glass-panel p-6 space-y-4">
        <span className="badge badge-red">Administrator Access</span>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Shield size={20} className="text-teal-400" /> Admin Command Login
        </h1>
        {error && <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs">{error}</div>}
        <form onSubmit={handleAdminLogin} className="space-y-3">
          <input className="input-dark" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Admin username" />
          <input type="password" className="input-dark" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" />
          <button type="submit" className="btn btn-primary w-full">
            <Lock size={15} /> Enter Admin Panel
          </button>
        </form>
      </div>
    );
  }

  const m = overview?.metrics || {};

  return (
    <div className="space-y-6">
      <div className="glass-panel p-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="badge badge-teal mb-1">Administrator Command Center</span>
          <h1 className="text-2xl font-bold text-white">LifeLink 3D Management &amp; Analytics</h1>
        </div>
        <button
          type="button"
          onClick={() => {
            setAdminToken("");
            setToken("");
          }}
          className="btn btn-ghost text-xs"
        >
          Sign Out Admin
        </button>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        {[
          { label: "Total Users", val: m.total_users ?? 0 },
          { label: "Active Donors", val: m.active_donors ?? 0 },
          { label: "Hospitals", val: m.registered_hospitals ?? 0 },
          { label: "Total Requests", val: m.total_requests ?? 0 },
          { label: "Completed", val: m.completed_requests ?? 0 },
          { label: "Suspicious Alerts", val: m.suspicious_requests ?? 0 },
        ].map((item) => (
          <div key={item.label} className="glass-card p-3.5">
            <div className="text-xl font-bold text-white">{item.val}</div>
            <div className="text-[11px] text-slate-400">{item.label}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "analytics", label: "Analytics & Stock" },
          { id: "requests", label: `Requests (${requests.length})` },
          { id: "verify", label: `Verify Donors & Hospitals` },
          { id: "users", label: `Users (${users.length})` },
          { id: "complaints", label: `Complaints (${complaints.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`btn text-xs ${tab === t.id ? "btn-primary" : "btn-ghost"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "analytics" && analytics && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass-card space-y-3">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <BarChart3 size={18} className="text-teal-400" /> Indexed Blood Inventory (Units)
            </h2>
            <div className="space-y-2">
              {Object.entries(analytics.stock_by_blood_group || {}).map(([bg, qty]) => (
                <div key={bg} className="flex items-center gap-3 text-xs">
                  <span className="w-10 font-bold text-rose-300">{bg}</span>
                  <div className="flex-1 h-3 bg-navy-950 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-rose-500 to-teal-400"
                      style={{ width: `${Math.min(100, (qty / 140) * 100)}%` }}
                    />
                  </div>
                  <span className="w-12 text-right font-mono text-slate-200">{qty}u</span>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-card space-y-3">
            <h2 className="text-lg font-bold text-white">Request Status Distribution</h2>
            <div className="space-y-2">
              {Object.entries(analytics.requests_by_status || {}).map(([st, count]) => (
                <div key={st} className="p-2.5 rounded-xl bg-navy-950/75 border border-slate-800 flex justify-between text-xs">
                  <span className="text-slate-200 font-semibold">{st}</span>
                  <span className="badge badge-teal">{count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "requests" && (
        <div className="glass-card space-y-3">
          <h2 className="text-lg font-bold text-white">Emergency Requests &amp; Suspicious / Duplicate Monitor</h2>
          <div className="space-y-2.5">
            {requests.map((r) => (
              <div key={r.request_id} className="p-3.5 rounded-xl bg-navy-950/75 border border-slate-800 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="mono text-xs text-teal-300 font-bold">{r.request_id}</span>
                    <div className="font-bold text-white text-sm">
                      {r.blood_group} ({r.units}u) — {r.hospital} ({r.location})
                    </div>
                    {r.is_suspicious && (
                      <div className="text-xs text-amber-300 flex items-center gap-1 mt-1">
                        <AlertTriangle size={12} /> Flagged: {r.duplicate_flag_reason}
                      </div>
                    )}
                  </div>
                  <span className="badge badge-red">{r.status}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {["Matching", "Hospital Confirmation", "Completed", "Cancelled"].map((st) => (
                    <button key={st} type="button" onClick={() => updateRequest(r.request_id, st)} className="btn btn-ghost text-[11px] py-1 px-2">
                      Set {st}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "verify" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass-card space-y-3">
            <h2 className="text-lg font-bold text-white">Hospitals &amp; Blood Banks Verification</h2>
            {hospitals.map((h) => (
              <div key={h.hospital_id} className="p-3 rounded-xl bg-navy-950/75 border border-slate-800 flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-sm text-white">{h.name}</div>
                  <div className="text-xs text-slate-400">{h.city} • License {h.license_no}</div>
                </div>
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => verifyEntity("hospital", h.hospital_id, "Verified")} className="btn btn-teal text-[11px] py-1 px-2">
                    <CheckCircle2 size={12} /> {h.is_verified ? "Verified" : "Approve"}
                  </button>
                  <button type="button" onClick={() => verifyEntity("hospital", h.hospital_id, "Rejected")} className="btn btn-ghost text-[11px] py-1 px-2">
                    <XCircle size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="glass-card space-y-3">
            <h2 className="text-lg font-bold text-white">Registered Donors Verification</h2>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {donors.map((d) => (
                <div key={d.donor_id} className="p-3 rounded-xl bg-navy-950/75 border border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm text-white">
                      {d.display_name} ({d.blood_group})
                    </div>
                    <div className="text-xs text-slate-400">{d.area}, {d.city} • {d.donor_code}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => verifyEntity("donor", d.donor_id, d.is_verified ? "Rejected" : "Verified")}
                    className={`btn text-[11px] py-1 px-2.5 ${d.is_verified ? "btn-teal" : "btn-ghost"}`}
                  >
                    {d.is_verified ? "Verified" : "Verify"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "users" && (
        <div className="glass-card space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Users size={18} className="text-teal-400" /> Registered Platform Accounts
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {users.map((u) => (
              <div key={u.user_id} className="p-3 rounded-xl bg-navy-950/75 border border-slate-800 text-xs flex justify-between items-center">
                <div>
                  <div className="font-bold text-white">{u.full_name}</div>
                  <div className="text-slate-400">{u.email} • {u.city}</div>
                </div>
                <span className="badge badge-teal uppercase">{u.role}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "complaints" && (
        <div className="glass-card space-y-3">
          <h2 className="text-lg font-bold text-white">Complaints &amp; Reports</h2>
          {complaints.map((c) => (
            <div key={c.complaint_id} className="p-3.5 rounded-xl bg-navy-950/75 border border-slate-800 space-y-2">
              <div className="flex justify-between">
                <div className="font-bold text-sm text-white">{c.subject}</div>
                <span className="badge badge-amber">{c.status}</span>
              </div>
              <p className="text-xs text-slate-300">{c.description}</p>
              <div className="flex gap-2">
                {["Investigating", "Resolved"].map((st) => (
                  <button key={st} type="button" onClick={() => updateComplaint(c.complaint_id, st)} className="btn btn-ghost text-[11px] py-1 px-2">
                    Mark {st}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
