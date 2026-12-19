import { useState } from "react";
import { Building2, HeartHandshake, User, UserPlus } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { apiRequest, BLOOD_GROUPS } from "../api";
import { useApp } from "../context/AppContext";

const ROLE_TABS = [
  { id: "user", label: "Normal User", icon: User, desc: "Search donors, submit & track emergency requests" },
  { id: "donor", label: "Blood Donor", icon: HeartHandshake, desc: "Manage availability & respond to urgent needs" },
  { id: "hospital", label: "Hospital / Blood Bank", icon: Building2, desc: "Manage inventory & coordinate requests" },
];

export default function RegisterPage() {
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get("role");
  const [role, setRole] = useState(
    ["user", "donor", "hospital"].includes(initialRole) ? initialRole : "user"
  );
  const { loginWithSession, dashboardPathForRole } = useApp();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    mobile: "",
    password: "",
    blood_group: "O+",
    city: "Bengaluru",
    area: "",
    facility_type: "Hospital",
    license_no: "",
    address: "",
    privacy_consent: true,
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await apiRequest("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ ...form, role }),
      });
      loginWithSession(data.token, data.user);
      navigate(dashboardPathForRole(data.user.role));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto py-4">
      <div className="glass-panel p-6 md:p-8 space-y-5">
        <div>
          <span className="badge badge-red mb-2">Join LifeLink 3D</span>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <UserPlus size={22} className="text-teal-400" /> Create Your Account
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Admin accounts are managed securely and created separately.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {ROLE_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRole(tab.id)}
              className={`p-3 rounded-xl border text-left transition-all ${
                role === tab.id
                  ? "bg-rose-600/20 border-rose-400 text-white"
                  : "bg-white/5 border-slate-700/70 text-slate-300 hover:border-slate-500"
              }`}
            >
              <tab.icon size={17} className={role === tab.id ? "text-rose-400" : "text-teal-400"} />
              <div className="text-sm font-bold mt-1.5">{tab.label}</div>
              <div className="text-[11px] text-slate-400 mt-0.5">{tab.desc}</div>
            </button>
          ))}
        </div>

        {error && <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-sm">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                {role === "hospital" ? "Hospital / Blood Bank Name" : "Full Name"}
              </label>
              <input
                required
                className="input-dark"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                placeholder={role === "hospital" ? "e.g. Apollo Regional Blood Bank" : "Your name"}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Email</label>
              <input
                type="email"
                required
                className="input-dark"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="email@example.com"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Mobile Number</label>
              <input
                required
                className="input-dark"
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                placeholder="+91-98..."
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Password</label>
              <input
                type="password"
                required
                minLength={6}
                className="input-dark"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Minimum 6 characters"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">City</label>
              <input
                required
                className="input-dark"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="Bengaluru, Chennai, Mumbai..."
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Area / Locality</label>
              <input
                className="input-dark"
                value={form.area}
                onChange={(e) => setForm({ ...form, area: e.target.value })}
                placeholder="e.g. Indiranagar, Adyar"
              />
            </div>
          </div>

          {role !== "hospital" ? (
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Blood Group</label>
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
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Facility Type</label>
                <select
                  className="select-dark"
                  value={form.facility_type}
                  onChange={(e) => setForm({ ...form, facility_type: e.target.value })}
                >
                  <option value="Hospital">Hospital</option>
                  <option value="Blood Bank">Blood Bank</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">License Number</label>
                <input
                  className="input-dark"
                  value={form.license_no}
                  onChange={(e) => setForm({ ...form, license_no: e.target.value })}
                  placeholder="Optional / Demo license"
                />
              </div>
            </div>
          )}

          <label className="flex items-start gap-2.5 text-xs text-slate-300 bg-white/5 p-3 rounded-xl border border-slate-700/60">
            <input
              type="checkbox"
              checked={form.privacy_consent}
              onChange={(e) => setForm({ ...form, privacy_consent: e.target.checked })}
              className="mt-0.5"
            />
            <span>
              I consent to privacy-protected relay notifications. My private mobile number or address will never be
              shown publicly without my explicit approval.
            </span>
          </label>

          <button type="submit" disabled={loading} className="btn btn-primary w-full">
            {loading ? "Creating Account..." : "Register & Enter Dashboard"}
          </button>
        </form>

        <p className="text-xs text-slate-400 text-center">
          Already registered?{" "}
          <Link to="/login" className="text-teal-300 font-semibold hover:underline">Sign In</Link>
        </p>
      </div>
    </div>
  );
}
