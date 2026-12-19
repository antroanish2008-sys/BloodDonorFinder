import { useEffect, useState } from "react";
import { Bell, CheckCircle2, HeartHandshake, History, XCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { apiRequest, formatTimestamp } from "../api";

export default function DonorDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  async function load() {
    try {
      const res = await apiRequest("/api/donors/me", { auth: true });
      setData(res);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function toggleAvailability() {
    if (!data?.donor) return;
    try {
      await apiRequest("/api/donors/me", {
        method: "PATCH",
        auth: true,
        body: JSON.stringify({ availability: !data.donor.availability }),
      });
      setStatusMsg("Availability updated.");
      load();
    } catch (err) {
      setStatusMsg(err.message);
    }
  }

  async function respondToRequest(requestId, decision) {
    setStatusMsg("");
    try {
      await apiRequest("/api/donors/me/respond", {
        method: "POST",
        auth: true,
        body: JSON.stringify({ request_id: requestId, decision }),
      });
      setStatusMsg(`Recorded '${decision}' for ${requestId}.`);
      load();
    } catch (err) {
      setStatusMsg(err.message);
    }
  }

  if (error) {
    return (
      <div className="glass-card max-w-lg mx-auto text-center space-y-3">
        <p className="text-rose-300 text-sm">{error}</p>
        <Link to="/login" className="btn btn-primary text-xs">Sign In as Donor</Link>
      </div>
    );
  }

  const donor = data?.donor;

  return (
    <div className="space-y-6">
      <div className="glass-panel p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="badge badge-red mb-2">
            <HeartHandshake size={12} /> Blood Donor Dashboard
          </span>
          <h1 className="text-2xl md:text-3xl font-bold text-white">
            {donor?.display_name || "Donor Profile"} ({donor?.blood_group || "--"})
          </h1>
          <p className="text-sm text-slate-400">
            Code: <span className="mono text-teal-300">{donor?.donor_code}</span> &bull; {donor?.area}, {donor?.city} &bull;{" "}
            {donor?.is_verified ? "Verified Donor" : "Verification Pending"}
          </p>
        </div>

        <button
          type="button"
          onClick={toggleAvailability}
          className={`btn ${donor?.availability ? "btn-teal" : "btn-ghost"}`}
        >
          Status: {donor?.availability ? "Available to Donate" : "Currently Unavailable"} (Toggle)
        </button>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-xl bg-teal-950/50 border border-teal-400/40 text-teal-200 text-sm">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 glass-card space-y-4">
          <h2 className="text-lg font-bold text-white">Incoming Compatible Blood Requests</h2>
          {(data?.incoming_requests || []).length === 0 ? (
            <p className="text-xs text-slate-400">No active compatible requests right now.</p>
          ) : (
            <div className="space-y-3">
              {data.incoming_requests.map((req) => (
                <div key={req.request_id} className="p-4 rounded-xl bg-navy-950/75 border border-slate-800 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="mono text-xs font-bold text-rose-300">{req.request_id}</span>
                      <div className="font-bold text-white">
                        {req.blood_group} ({req.units} unit(s)) — {req.hospital}
                      </div>
                      <div className="text-xs text-slate-400">
                        {req.location} &bull; Urgency: {req.urgency} &bull; Status: {req.status}
                      </div>
                    </div>
                    {req.my_response && <span className="badge badge-teal">You: {req.my_response}</span>}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => respondToRequest(req.request_id, "Accepted")}
                      className="btn btn-teal text-xs py-1.5"
                    >
                      <CheckCircle2 size={14} /> Accept Request
                    </button>
                    <button
                      type="button"
                      onClick={() => respondToRequest(req.request_id, "Declined")}
                      className="btn btn-ghost text-xs py-1.5"
                    >
                      <XCircle size={14} /> Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="glass-card space-y-3">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <History size={17} className="text-teal-400" /> Donation History
            </h2>
            {(data?.donation_history || []).length === 0 ? (
              <p className="text-xs text-slate-400">No donations logged yet.</p>
            ) : (
              <div className="space-y-2">
                {data.donation_history.map((h) => (
                  <div key={h.history_id} className="p-3 rounded-xl bg-navy-950/70 border border-slate-800 text-xs">
                    <div className="font-bold text-white">{h.hospital_name}</div>
                    <div className="text-slate-400 mt-0.5">
                      {h.blood_group} • {h.units} unit(s) • {formatTimestamp(h.donated_at)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="glass-card space-y-3">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Bell size={17} className="text-amber-400" /> Notifications
            </h2>
            <div className="space-y-2">
              {(data?.notifications || []).map((n) => (
                <div key={n.notification_id} className="p-3 rounded-xl bg-navy-950/70 border border-slate-800 text-xs">
                  <div className="font-bold text-white">{n.title}</div>
                  <div className="text-slate-400 mt-0.5">{n.message}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
