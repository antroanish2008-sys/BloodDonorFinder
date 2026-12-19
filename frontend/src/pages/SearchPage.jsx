import { useEffect, useState } from "react";
import { Building2, CheckCircle2, MapPin, Send, ShieldCheck, Sparkles, Users } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { apiRequest, BLOOD_GROUPS, formatRelativeFreshness } from "../api";
import BloodMap from "../components/BloodMap";

export default function SearchPage() {
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(searchParams.get("tab") === "banks" ? "banks" : "donors");
  const [bloodGroup, setBloodGroup] = useState(searchParams.get("blood_group") || "O+");
  const [city, setCity] = useState(searchParams.get("location") || "Bengaluru");
  const [area, setArea] = useState("");
  const [radiusKm, setRadiusKm] = useState(50);
  const [availableOnly, setAvailableOnly] = useState(true);
  const [includeCompatible, setIncludeCompatible] = useState(true);

  const [donorData, setDonorData] = useState(null);
  const [bankData, setBankData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [relayMsg, setRelayMsg] = useState("");

  async function runSearch(e) {
    if (e) e.preventDefault();
    setLoading(true);
    setRelayMsg("");
    try {
      const donorQs = new URLSearchParams({
        blood_group: bloodGroup,
        city: city.trim(),
        area: area.trim(),
        radius_km: String(radiusKm),
        available_only: String(availableOnly),
        include_compatible: String(includeCompatible),
      });
      const bankQs = new URLSearchParams({
        blood_group: bloodGroup,
        location: city.trim() || "Bengaluru",
        include_compatible: String(includeCompatible),
      });

      const [dRes, bRes] = await Promise.all([
        apiRequest(`/api/donors/match?${donorQs.toString()}`),
        apiRequest(`/api/search?${bankQs.toString()}`),
      ]);
      setDonorData(dRes);
      setBankData(bRes);
    } catch {
      // keep existing UI clear
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    runSearch();
  }, []);

  async function sendRelay(donor) {
    try {
      const res = await apiRequest("/api/donors/contact-request", {
        method: "POST",
        body: JSON.stringify({
          donor_id: donor.donor_id,
          message: `Urgent ${bloodGroup} inquiry in ${city || donor.city}. Please review your Donor Dashboard.`,
        }),
      });
      setRelayMsg(`${res.donor_code}: ${res.message}`);
    } catch (err) {
      setRelayMsg(err.message);
    }
  }

  const donors = donorData?.donors || [];
  const banks = bankData?.results || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="badge badge-teal mb-2">
            <Sparkles size={12} /> AI Smart Donor Matching &amp; Stock Search
          </span>
          <h1 className="text-3xl font-bold text-white">Smart Blood Donor Finder</h1>
          <p className="text-sm text-slate-400">
            AI ranks consented compatible donors by blood compatibility, distance radius, availability, and verification.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("donors")}
            className={`btn text-xs ${activeTab === "donors" ? "btn-primary" : "btn-ghost"}`}
          >
            <Users size={15} /> Matching Donors ({donors.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("banks")}
            className={`btn text-xs ${activeTab === "banks" ? "btn-teal" : "btn-ghost"}`}
          >
            <Building2 size={15} /> Blood Banks ({banks.length})
          </button>
        </div>
      </div>

      {/* Filters */}
      <form onSubmit={runSearch} className="glass-panel p-5 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-300 uppercase mb-2">Blood Group</label>
          <div className="flex flex-wrap gap-2">
            {BLOOD_GROUPS.map((bg) => (
              <button
                type="button"
                key={bg}
                onClick={() => setBloodGroup(bg)}
                className={`bg-pill ${bloodGroup === bg ? "active" : ""}`}
              >
                {bg}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">City</label>
            <input
              className="input-dark"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Bengaluru, Chennai..."
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Area / Locality</label>
            <input
              className="input-dark"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              placeholder="Optional area"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Radius ({radiusKm} km)</label>
            <input
              type="range"
              min="5"
              max="100"
              step="5"
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
              className="w-full accent-rose-500 mt-2.5"
            />
          </div>
          <div className="flex flex-col justify-center gap-2 text-xs text-slate-300">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={availableOnly} onChange={(e) => setAvailableOnly(e.target.checked)} />
              Available donors only
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={includeCompatible} onChange={(e) => setIncludeCompatible(e.target.checked)} />
              Include compatible RBCs
            </label>
          </div>
          <div className="flex items-end">
            <button type="submit" disabled={loading} className="btn btn-primary w-full">
              {loading ? "Matching..." : "Run AI Match"}
            </button>
          </div>
        </div>
      </form>

      {relayMsg && (
        <div className="p-3.5 rounded-xl bg-teal-950/50 border border-teal-400/40 text-teal-200 text-sm">
          {relayMsg}
        </div>
      )}

      {/* Interactive Map */}
      <div className="glass-card">
        <h2 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
          <MapPin size={18} className="text-rose-400" /> Interactive Geospatial Map
        </h2>
        <BloodMap results={banks} donors={donors} />
      </div>

      {/* Results List */}
      {activeTab === "donors" ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-white">AI-Prioritized Donor Candidates</h2>
            <span className="text-xs text-slate-400">Private addresses &amp; phone numbers are relay-protected</span>
          </div>

          {donors.length === 0 ? (
            <div className="glass-card text-sm text-slate-400">
              No consented demo donors matched these exact filters. Try expanding the radius or clearing the area filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {donors.map((d) => (
                <div key={d.donor_id} className="glass-card flex flex-col justify-between space-y-3">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-bold px-2.5 py-0.5 rounded-lg bg-rose-600/25 border border-rose-400/40 text-rose-200">
                        {d.blood_group}
                      </span>
                      <span className="badge badge-teal">AI Score {d.match_score}%</span>
                    </div>
                    <div className="font-bold text-white text-base">{d.display_name}</div>
                    <div className="text-xs text-slate-400 flex items-center gap-1">
                      <MapPin size={12} className="text-teal-400" />
                      {d.area}, {d.city}
                      {d.distance_km != null && ` • ~${d.distance_km} km away`}
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <span className={`badge ${d.availability ? "badge-teal" : "badge-slate"}`}>
                        {d.availability ? "Available" : "Unavailable"}
                      </span>
                      {d.is_verified && (
                        <span className="badge badge-amber">
                          <CheckCircle2 size={11} /> Verified
                        </span>
                      )}
                      {d.is_sample && <span className="badge badge-slate">Demo Record</span>}
                    </div>
                    <p className="text-[11px] text-slate-400 pt-1">{d.match_reason}</p>
                  </div>

                  <button type="button" onClick={() => sendRelay(d)} className="btn btn-teal text-xs w-full">
                    <Send size={13} /> Send Consent Relay Request
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-white">Participating Sample Blood Banks</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {banks.map((b) => (
              <div key={b.bank_id} className="glass-card space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-white">{b.name}</div>
                    <div className="text-xs text-slate-400">{b.address}, {b.city}</div>
                  </div>
                  <span className={`badge ${b.available ? "badge-teal" : "badge-red"}`}>
                    {b.blood_group}: {b.units} units
                  </span>
                </div>
                <div className="text-xs text-slate-400">
                  {formatRelativeFreshness(b.updated_at)} &bull; {b.source}
                  {b.distance_km != null && ` • ${b.distance_km} km`}
                </div>
                {b.compatible_alternatives?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {b.compatible_alternatives.map((alt) => (
                      <span key={alt.blood_group} className="badge badge-slate">
                        Compatible {alt.blood_group}: {alt.units}u
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="glass-card border-amber-500/30 bg-amber-950/10 flex items-center gap-2.5 text-xs text-slate-300">
        <ShieldCheck size={16} className="text-amber-400 shrink-0" />
        <span>
          {donorData?.disclaimer ||
            "Final transfusion compatibility and donation eligibility must always be confirmed by qualified medical professionals."}
        </span>
      </div>
    </div>
  );
}
