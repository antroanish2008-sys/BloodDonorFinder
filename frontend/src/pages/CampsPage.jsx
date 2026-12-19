import { useEffect, useState } from "react";
import { Calendar, Clock, MapPin, Phone } from "lucide-react";
import { apiRequest } from "../api";

export default function CampsPage() {
  const [city, setCity] = useState("");
  const [camps, setCamps] = useState([]);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadCamps(cityFilter = "") {
    setLoading(true);
    try {
      const qs = cityFilter.trim() ? `?city=${encodeURIComponent(cityFilter.trim())}` : "";
      const res = await apiRequest(`/api/camps${qs}`);
      setCamps(res.camps || []);
      setNotice(res.notice || "");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCamps("");
  }, []);

  return (
    <div className="space-y-6">
      <div className="glass-panel p-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="badge badge-teal mb-2">Community Drives</span>
          <h1 className="text-3xl font-bold text-white">Upcoming Blood Donation Camps</h1>
          <p className="text-sm text-slate-400 mt-1">
            Community and civic donation drives listed from sample organizer records.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadCamps(city);
          }}
          className="flex gap-2"
        >
          <input
            className="input-dark"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Filter by city..."
          />
          <button type="submit" className="btn btn-primary">Filter</button>
        </form>
      </div>

      {notice && (
        <div className="glass-card border-amber-500/30 bg-amber-950/15 text-xs text-amber-200">{notice}</div>
      )}

      {loading ? (
        <p className="text-sm text-slate-400">Loading donation camps...</p>
      ) : camps.length === 0 ? (
        <div className="glass-card text-sm text-slate-400">No donation camps matched your city filter.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {camps.map((camp) => (
            <div key={camp.camp_id} className="glass-card space-y-2.5">
              <div className="flex justify-between items-start gap-2">
                <h3 className="font-bold text-white text-base">{camp.organizer}</h3>
                {camp.is_sample && <span className="badge badge-amber">Sample</span>}
              </div>
              <div className="text-xs text-slate-300 flex items-center gap-1.5">
                <MapPin size={14} className="text-teal-400" />
                {camp.venue}, <strong>{camp.city}</strong>
              </div>
              <div className="text-xs text-slate-300 flex items-center gap-3">
                <span className="flex items-center gap-1"><Calendar size={14} className="text-rose-400" /> {camp.event_date}</span>
                <span className="flex items-center gap-1"><Clock size={14} className="text-teal-400" /> {camp.event_time}</span>
              </div>
              <div className="text-xs text-slate-400 flex items-center gap-1.5">
                <Phone size={13} /> {camp.contact}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
