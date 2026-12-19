import { useState } from "react";
import { CheckCircle2, Loader2, Play, Sparkles, XCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api";

const INITIAL_STEPS = [
  { id: "health", title: "1. Backend API & Data Source Health", status: "idle", detail: "" },
  { id: "request", title: "2. Create Emergency Blood Request (Normal User)", status: "idle", detail: "" },
  { id: "match", title: "3. AI Smart Donor Matching (O+, Bengaluru)", status: "idle", detail: "" },
  { id: "donor", title: "4. Donor Login & Accept Request", status: "idle", detail: "" },
  { id: "hospital", title: "5. Hospital Stock Update & Confirmation", status: "idle", detail: "" },
  { id: "ai", title: "6. Bilingual AI Voice Assistant (EN / தமிழ்)", status: "idle", detail: "" },
  { id: "admin", title: "7. Admin Analytics Snapshot", status: "idle", detail: "" },
];

export default function LiveDemoPage() {
  const [steps, setSteps] = useState(INITIAL_STEPS);
  const [running, setRunning] = useState(false);
  const [createdReqId, setCreatedReqId] = useState("");
  const [done, setDone] = useState(false);

  function updateStep(id, patch) {
    setSteps((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }

  async function runDemo() {
    setRunning(true);
    setDone(false);
    setCreatedReqId("");
    setSteps(INITIAL_STEPS.map((s) => ({ ...s, status: "idle", detail: "" })));

    try {
      // 1. Health
      updateStep("health", { status: "running" });
      const health = await apiRequest("/api/health");
      updateStep("health", {
        status: "pass",
        detail: `API status: ${health.status} • Mode: ${health.data_source?.source_name || "Sample"}`,
      });

      // 2. Login Normal User & Create Request
      updateStep("request", { status: "running" });
      const uLogin = await apiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: "user@lifelink3d.demo", password: "DemoUser@2026" }),
      });
      const created = await apiRequest("/api/requests", {
        method: "POST",
        headers: { Authorization: `Bearer ${uLogin.token}` },
        body: JSON.stringify({
          blood_group: "O+",
          units: 2,
          hospital: "LifeLink 3D Live Demo Hospital",
          location: "Bengaluru",
          urgency: "Critical",
          required_datetime: "Today, Immediate Demo",
          contact_person: "Live Demo User",
          contact_method: "+91-98000-55555",
          notes: "Interactive Live Demo verification request.",
        }),
      });
      const rid = created.request.request_id;
      setCreatedReqId(rid);
      updateStep("request", {
        status: "pass",
        detail: `Created ${rid} • ${created.donor_chain_init?.total_queued || 0} consented donors queued`,
      });

      // 3. AI Smart Donor Matching
      updateStep("match", { status: "running" });
      const match = await apiRequest("/api/donors/match?blood_group=O%2B&city=Bengaluru&radius_km=50");
      const top = match.donors?.[0];
      updateStep("match", {
        status: "pass",
        detail: `Matched ${match.count} donors • Top: ${top?.display_name || "N/A"} (${top?.match_score || 0}% score)`,
      });

      // 4. Donor Login & Accept
      updateStep("donor", { status: "running" });
      const dLogin = await apiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: "donor@lifelink3d.demo", password: "DemoDonor@2026" }),
      });
      const dResp = await apiRequest("/api/donors/me/respond", {
        method: "POST",
        headers: { Authorization: `Bearer ${dLogin.token}` },
        body: JSON.stringify({ request_id: rid, decision: "Accepted", note: "Accepted via Live Demo" }),
      });
      updateStep("donor", {
        status: "pass",
        detail: `Donor accepted ${rid} → Status: ${dResp.request.status}`,
      });

      // 5. Hospital Update Stock & Confirm
      updateStep("hospital", { status: "running" });
      const hLogin = await apiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: "hospital@lifelink3d.demo", password: "DemoHospital@2026" }),
      });
      const stock = await apiRequest("/api/hospital/inventory", {
        method: "PUT",
        headers: { Authorization: `Bearer ${hLogin.token}` },
        body: JSON.stringify({ blood_group: "O+", units: 24 }),
      });
      const hUpd = await apiRequest(`/api/hospital/requests/${rid}`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${hLogin.token}` },
        body: JSON.stringify({ status: "Hospital Confirmation" }),
      });
      updateStep("hospital", {
        status: "pass",
        detail: `O+ stock updated to ${stock.stock.units}u • Status: ${hUpd.request.status}`,
      });

      // 6. Bilingual AI Assistant
      updateStep("ai", { status: "running" });
      const [aiEn, aiTa] = await Promise.all([
        apiRequest("/api/assistant/chat", {
          method: "POST",
          body: JSON.stringify({ message: "Find O+ donors in Bengaluru", language: "en" }),
        }),
        apiRequest("/api/assistant/chat", {
          method: "POST",
          body: JSON.stringify({ message: "3டி நகரம் திற", language: "ta" }),
        }),
      ]);
      updateStep("ai", {
        status: "pass",
        detail: `EN → ${aiEn.action?.to || "reply"} • தமிழ் → ${aiTa.action?.to || "reply"}`,
      });

      // 7. Admin Analytics
      updateStep("admin", { status: "running" });
      const aLogin = await apiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: "admin@lifelink3d.demo", password: "LifeLink@Admin2026" }),
      });
      const adm = await apiRequest("/api/admin/dashboard", {
        headers: { Authorization: `Bearer ${aLogin.token}` },
      });
      updateStep("admin", {
        status: "pass",
        detail: `Users: ${adm.metrics.total_users} • Active Donors: ${adm.metrics.active_donors} • Requests: ${adm.metrics.total_requests}`,
      });

      setDone(true);
    } catch (err) {
      setSteps((prev) =>
        prev.map((s) => (s.status === "running" ? { ...s, status: "fail", detail: err.message } : s))
      );
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="glass-panel p-6 md:p-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="badge badge-teal mb-2">
            <Sparkles size={12} /> Interactive Verification
          </span>
          <h1 className="text-3xl font-bold text-white">LifeLink 3D Live Demo</h1>
          <p className="text-sm text-slate-300 mt-1">
            Click once to run the complete fictional demo workflow across User, AI Matching, Donor, Hospital, Voice AI, and Admin.
          </p>
        </div>

        <button type="button" onClick={runDemo} disabled={running} className="btn btn-primary px-6 py-3">
          {running ? <Loader2 size={17} className="animate-spin" /> : <Play size={17} />}
          {running ? "Running Demo..." : "Run Live Demo"}
        </button>
      </div>

      <div className="space-y-3">
        {steps.map((s) => (
          <div
            key={s.id}
            className={`glass-card py-3.5 px-4 flex items-center justify-between gap-3 ${
              s.status === "pass"
                ? "border-teal-400/50"
                : s.status === "fail"
                ? "border-rose-500/60"
                : s.status === "running"
                ? "border-amber-400/60"
                : ""
            }`}
          >
            <div className="flex items-center gap-3">
              {s.status === "pass" && <CheckCircle2 size={20} className="text-teal-400 shrink-0" />}
              {s.status === "fail" && <XCircle size={20} className="text-rose-400 shrink-0" />}
              {s.status === "running" && <Loader2 size={20} className="text-amber-300 animate-spin shrink-0" />}
              {s.status === "idle" && (
                <div className="w-5 h-5 rounded-full border border-slate-600 shrink-0" />
              )}
              <div>
                <div className="text-sm font-bold text-white">{s.title}</div>
                {s.detail && <div className="text-xs text-slate-300 mt-0.5">{s.detail}</div>}
              </div>
            </div>
            <span className="text-[11px] uppercase font-mono text-slate-400 shrink-0">
              {s.status === "idle" ? "Ready" : s.status}
            </span>
          </div>
        ))}
      </div>

      {done && createdReqId && (
        <div className="glass-panel p-5 border-teal-400/40 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-teal-200">
            All 7 demo steps passed! Live request created:{" "}
            <strong className="mono text-white">{createdReqId}</strong>
          </div>
          <div className="flex gap-2">
            <Link to={`/track/${createdReqId}`} className="btn btn-teal text-xs">
              Track {createdReqId}
            </Link>
            <Link to="/" className="btn btn-ghost text-xs">
              Back to 3D City
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
