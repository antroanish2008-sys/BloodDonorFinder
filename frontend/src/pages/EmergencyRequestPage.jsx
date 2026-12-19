import { useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Link } from "react-router-dom";
import { apiRequest, BLOOD_GROUPS } from "../api";
import { useApp } from "../context/AppContext";

export default function EmergencyRequestPage() {
  const { user } = useApp();
  const [form, setForm] = useState({
    blood_group: "O+",
    units: 2,
    hospital: "",
    location: user?.city || "Bengaluru",
    urgency: "Critical",
    required_datetime: "",
    contact_person: user?.full_name || "",
    contact_method: user?.mobile || "",
    notes: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const data = await apiRequest("/api/requests", {
        method: "POST",
        auth: true,
        body: JSON.stringify({
          ...form,
          units: Number(form.units),
          requester_name: form.contact_person,
        }),
      });
      setCreated(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (created) {
    const req = created.request;
    return (
      <div className="max-w-2xl mx-auto glass-panel p-6 md:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <CheckCircle2 size={28} className="text-teal-400" />
          <div>
            <span className="badge badge-teal">Dispatched</span>
            <h1 className="text-2xl font-bold text-white mt-1">Emergency Request Submitted</h1>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-navy-900 border border-slate-700 space-y-2 text-sm">
          <div>
            Request ID: <strong className="mono text-rose-300">{req.request_id}</strong>
          </div>
          <div>
            Blood Group &amp; Units: <strong>{req.blood_group}</strong> ({req.units} unit(s))
          </div>
          <div>
            Hospital: <strong>{req.hospital}</strong> ({req.location})
          </div>
          <div>
            Donor Chain: <strong>{created.donor_chain_init?.total_queued || 0} consented donor(s) queued</strong>
          </div>
        </div>

        {req.is_suspicious && (
          <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-500/40 text-xs text-amber-200">
            Review Flag: {req.duplicate_flag_reason}
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <Link to={`/track/${req.request_id}`} className="btn btn-primary">
            Track Request Status
          </Link>
          <button type="button" onClick={() => setCreated(null)} className="btn btn-ghost">
            Submit Another Request
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto glass-panel p-6 md:p-8 space-y-5">
      <div>
        <span className="badge badge-red mb-2">
          <AlertTriangle size={12} /> Urgent Coordination
        </span>
        <h1 className="text-2xl font-bold text-white">Create Emergency Blood Request</h1>
        <p className="text-sm text-slate-400 mt-1">
          Submit urgent requirements to notify matching consented donors and track hospital confirmation.
        </p>
      </div>

      {error && <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-sm">{error}</div>}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Required Blood Group</label>
            <select
              className="select-dark"
              value={form.blood_group}
              onChange={(e) => setForm({ ...form, blood_group: e.target.value })}
            >
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>{bg}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Number of Units (1-20)</label>
            <input
              type="number"
              min="1"
              max="20"
              required
              className="input-dark"
              value={form.units}
              onChange={(e) => setForm({ ...form, units: e.target.value })}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Hospital Name</label>
            <input
              required
              className="input-dark"
              value={form.hospital}
              onChange={(e) => setForm({ ...form, hospital: e.target.value })}
              placeholder="e.g. St. Nova Emergency Hospital"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Hospital Location / City</label>
            <input
              required
              className="input-dark"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="e.g. Indiranagar, Bengaluru"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Urgency</label>
            <select
              className="select-dark"
              value={form.urgency}
              onChange={(e) => setForm({ ...form, urgency: e.target.value })}
            >
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Standard">Standard</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Required Date &amp; Time</label>
            <input
              className="input-dark"
              value={form.required_datetime}
              onChange={(e) => setForm({ ...form, required_datetime: e.target.value })}
              placeholder="e.g. Today, 05:00 PM"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Contact Person</label>
            <input
              required
              className="input-dark"
              value={form.contact_person}
              onChange={(e) => setForm({ ...form, contact_person: e.target.value })}
              placeholder="Attender / Coordinator name"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Contact Phone or Email</label>
            <input
              required
              className="input-dark"
              value={form.contact_method}
              onChange={(e) => setForm({ ...form, contact_method: e.target.value })}
              placeholder="+91-98..."
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Emergency Description</label>
          <textarea
            rows={3}
            className="textarea-dark"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Ward details or clinical urgency notes (avoid sensitive personal IDs)..."
          />
        </div>

        <button type="submit" disabled={submitting} className="btn btn-primary w-full">
          {submitting ? "Submitting & Matching Donors..." : "Submit Emergency Request"}
        </button>
      </form>
    </div>
  );
}
