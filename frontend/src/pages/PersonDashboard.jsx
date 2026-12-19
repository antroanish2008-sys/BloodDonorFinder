import { useEffect, useState } from "react";
import { AlertTriangle, Bell, Building2, MapPin, MessageSquareWarning, Mic, Search, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api";
import { useApp } from "../context/AppContext";

export default function PersonDashboard() {
  const { user, setAssistantOpen } = useApp();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [complaint, setComplaint] = useState({ subject: "", description: "" });
  const [compStatus, setCompStatus] = useState("");

  useEffect(() => {
    apiRequest("/api/user/dashboard", { auth: true })
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  async function submitComplaint(e) {
    e.preventDefault();
    setCompStatus("");
    try {
      const res = await apiRequest("/api/complaints", {
        method: "POST",
        auth: true,
        body: JSON.stringify(complaint),
      });
      setCompStatus(res.message);
      setComplaint({ subject: "", description: "" });
    } catch (err) {
      setCompStatus(err.message);
    }
  }

  if (error) {
    return (
      <div className="glass-card max-w-lg mx-auto text-center space-y-3">
        <p className="text-rose-300 text-sm">{error}</p>
        <Link to="/login" className="btn btn-primary text-xs">Sign In to Continue</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="glass-panel p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="badge badge-teal mb-2">Normal User / Receiver Dashboard</span>
          <h1 className="text-2xl md:text-3xl font-bold text-white">
            Welcome, {data?.user?.full_name || user?.full_name || "Guest"}
          </h1>
          <p className="text-sm text-slate-400">
            City: {data?.user?.city || "Bengaluru"} &bull; Blood Group: {data?.user?.blood_group || "Not set"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link to="/search" className="btn btn-teal text-xs">
            <Search size={15} /> Find Donor
          </Link>
          <Link to="/emergency" className="btn btn-primary text-xs">
            <AlertTriangle size={15} /> Emergency Request
          </Link>
          <button type="button" onClick={() => setAssistantOpen(true)} className="btn btn-ghost text-xs">
            <Mic size={15} className="text-teal-400" /> AI Assistant
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Nearby Donors */}
        <div className="glass-card space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Users size={18} className="text-teal-400" /> Nearby Matching Donors (Sample)
          </h2>
          {(data?.nearby_donors || []).length === 0 ? (
            <p className="text-xs text-slate-400">No nearby matching donors found.</p>
          ) : (
            <div className="space-y-2.5">
              {data.nearby_donors.map((d) => (
                <div key={d.donor_id} className="p-3 rounded-xl bg-navy-950/70 border border-slate-800 flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-sm text-white">
                      {d.display_name} <span className="text-rose-400 ml-1">({d.blood_group})</span>
                    </div>
                    <div className="text-xs text-slate-400 flex items-center gap-1">
                      <MapPin size={11} /> {d.area}, {d.city} {d.distance_km != null && `• ~${d.distance_km} km`}
                    </div>
                  </div>
                  <span className="badge badge-teal">{d.match_score}% Match</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Nearby Hospitals & Blood Banks */}
        <div className="glass-card space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Building2 size={18} className="text-rose-400" /> Nearby Hospitals &amp; Blood Banks
          </h2>
          <div className="space-y-2.5">
            {(data?.nearby_hospitals || []).map((h) => (
              <div key={h.hospital_id} className="p-3 rounded-xl bg-navy-950/70 border border-slate-800">
                <div className="flex items-center justify-between">
                  <div className="font-semibold text-sm text-white">{h.name}</div>
                  <span className={`badge ${h.is_verified ? "badge-teal" : "badge-amber"}`}>
                    {h.is_verified ? "Verified" : "Pending"}
                  </span>
                </div>
                <div className="text-xs text-slate-400 mt-1">{h.address}, {h.city}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* My Requests & Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card space-y-3">
          <h2 className="text-lg font-bold text-white">My Emergency Requests</h2>
          {(data?.my_requests || []).length === 0 ? (
            <p className="text-xs text-slate-400">You have not submitted any requests under this session yet.</p>
          ) : (
            <div className="space-y-2">
              {data.my_requests.map((r) => (
                <Link
                  key={r.request_id}
                  to={`/track/${r.request_id}`}
                  className="block p-3 rounded-xl bg-navy-950/70 border border-slate-800 hover:border-teal-400/50"
                >
                  <div className="flex justify-between text-sm">
                    <span className="mono font-bold text-teal-300">{r.request_id}</span>
                    <span className="badge badge-red">{r.status}</span>
                  </div>
                  <div className="text-xs text-slate-300 mt-1">
                    {r.blood_group} ({r.units}u) • {r.hospital}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Bell size={17} className="text-amber-400" /> Recent Notifications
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

      {/* Complaint / Feedback Form */}
      <form onSubmit={submitComplaint} className="glass-card space-y-3">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <MessageSquareWarning size={18} className="text-amber-400" /> Report Issue / Complaint to Admin
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            required
            className="input-dark"
            placeholder="Subject"
            value={complaint.subject}
            onChange={(e) => setComplaint({ ...complaint, subject: e.target.value })}
          />
          <input
            required
            className="input-dark md:col-span-2"
            placeholder="Describe the issue..."
            value={complaint.description}
            onChange={(e) => setComplaint({ ...complaint, description: e.target.value })}
          />
        </div>
        <div className="flex items-center justify-between">
          <button type="submit" className="btn btn-ghost text-xs">Submit Report</button>
          {compStatus && <span className="text-xs text-teal-300">{compStatus}</span>}
        </div>
      </form>
    </div>
  );
}
