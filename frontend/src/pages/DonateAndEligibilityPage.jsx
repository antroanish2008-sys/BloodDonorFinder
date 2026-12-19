import { useState } from "react";
import { CheckCircle2, HeartHandshake, KeyRound } from "lucide-react";
import { apiRequest, BLOOD_GROUPS } from "../api";

const ELIGIBILITY_ITEMS = [
  { id: "age", label: "Aged between 18 and 65 years" },
  { id: "weight", label: "Body weight at least 50 kg" },
  { id: "interval", label: "At least 90 days since last whole-blood donation" },
  { id: "health", label: "Feeling healthy today with no active fever or infection" },
];

export default function DonateAndEligibilityPage() {
  const [checks, setChecks] = useState({});
  const [form, setForm] = useState({
    blood_group: "O+",
    city: "Bengaluru",
    area: "",
    contact_ref: "",
    consent: false,
  });
  const [submitErr, setSubmitErr] = useState("");
  const [registered, setRegistered] = useState(null);

  const [respToken, setRespToken] = useState("");
  const [respDecision, setRespDecision] = useState("Accepted");
  const [respNote, setRespNote] = useState("");
  const [respOutcome, setRespOutcome] = useState(null);
  const [respError, setRespError] = useState("");

  const allChecked = ELIGIBILITY_ITEMS.every((item) => checks[item.id]);

  async function handleRegister(e) {
    e.preventDefault();
    setSubmitErr("");
    try {
      const res = await apiRequest("/api/donors/register", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setRegistered(res);
    } catch (err) {
      setSubmitErr(err.message);
    }
  }

  async function handleRespond(e) {
    e.preventDefault();
    setRespError("");
    setRespOutcome(null);
    try {
      const res = await apiRequest("/api/donor-chain/respond", {
        method: "POST",
        body: JSON.stringify({
          response_token: respToken.trim(),
          decision: respDecision,
          note: respNote,
        }),
      });
      setRespOutcome(res);
    } catch (err) {
      setRespError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="glass-panel p-6">
        <span className="badge badge-teal mb-2">Consent-First Network</span>
        <h1 className="text-3xl font-bold text-white">Voluntary Donor Opt-In &amp; Readiness</h1>
        <p className="text-sm text-slate-400 mt-1">
          Join the Smart Backup Donor Chain with explicit consent, or submit a donor chain token response.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleRegister} className="glass-card space-y-4">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <HeartHandshake size={18} className="text-rose-400" /> Quick Backup Donor Opt-In
          </h2>
          {submitErr && <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">{submitErr}</div>}
          {registered && (
            <div className="p-3 rounded-xl bg-teal-950/50 border border-teal-400/40 text-xs text-teal-200">
              {registered.message} Code: <strong className="mono">{registered.donor_code}</strong>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Blood Group</label>
              <select className="select-dark" value={form.blood_group} onChange={(e) => setForm({ ...form, blood_group: e.target.value })}>
                {BLOOD_GROUPS.map((bg) => <option key={bg} value={bg}>{bg}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">City</label>
              <input required className="input-dark" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Area / Neighbourhood</label>
              <input required className="input-dark" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} placeholder="e.g. Indiranagar" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Private Relay Phone / Email</label>
              <input required className="input-dark" value={form.contact_ref} onChange={(e) => setForm({ ...form, contact_ref: e.target.value })} placeholder="+91-98..." />
            </div>
          </div>

          <label className="flex items-start gap-2 text-xs text-slate-300">
            <input type="checkbox" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} className="mt-0.5" />
            <span>I explicitly consent to receive staged emergency relay notifications (private details stay hidden).</span>
          </label>

          <button type="submit" className="btn btn-primary w-full">Join Backup Donor Chain</button>
        </form>

        <div className="space-y-6">
          <div className="glass-card space-y-3">
            <h2 className="text-lg font-bold text-white">Self Readiness Check</h2>
            {ELIGIBILITY_ITEMS.map((item) => (
              <label key={item.id} className="flex items-center gap-2.5 text-sm text-slate-300">
                <input
                  type="checkbox"
                  checked={!!checks[item.id]}
                  onChange={(e) => setChecks({ ...checks, [item.id]: e.target.checked })}
                />
                <span>{item.label}</span>
              </label>
            ))}
            {allChecked && (
              <div className="p-2.5 rounded-xl bg-teal-950/50 border border-teal-400/40 text-xs text-teal-200 flex items-center gap-2">
                <CheckCircle2 size={15} /> Basic checklist complete; final medical officer screening applies at the blood bank.
              </div>
            )}
          </div>

          <form onSubmit={handleRespond} className="glass-card space-y-3">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <KeyRound size={17} className="text-teal-400" /> Respond Using Chain Token
            </h2>
            {respError && <div className="text-xs text-rose-300">{respError}</div>}
            {respOutcome && <div className="text-xs text-teal-300">Recorded response: {respOutcome.decision}</div>}
            <input className="input-dark mono text-xs" value={respToken} onChange={(e) => setRespToken(e.target.value)} placeholder="Paste response token" required />
            <div className="grid grid-cols-2 gap-2">
              <select className="select-dark text-xs" value={respDecision} onChange={(e) => setRespDecision(e.target.value)}>
                <option value="Accepted">Accepted</option>
                <option value="Declined">Declined</option>
              </select>
              <input className="input-dark text-xs" value={respNote} onChange={(e) => setRespNote(e.target.value)} placeholder="Optional note" />
            </div>
            <button type="submit" className="btn btn-teal text-xs w-full">Submit Token Response</button>
          </form>
        </div>
      </div>
    </div>
  );
}
