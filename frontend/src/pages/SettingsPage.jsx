import { useState } from "react";
import { Lock, Settings, Shield, Trash2 } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest, BLOOD_GROUPS } from "../api";
import { useApp } from "../context/AppContext";

export default function SettingsPage() {
  const { user, setUser, language, setLanguage, reducedMotion, setReducedMotion, logout } = useApp();
  const navigate = useNavigate();

  const [profile, setProfile] = useState({
    full_name: user?.full_name || "",
    mobile: user?.mobile || "",
    city: user?.city || "",
    area: user?.area || "",
    blood_group: user?.blood_group || "O+",
    privacy_consent: user?.privacy_consent ?? true,
    notifications_enabled: user?.notifications_enabled ?? true,
  });
  const [passwords, setPasswords] = useState({ current_password: "", new_password: "" });
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  async function saveProfile(e) {
    e.preventDefault();
    setMsg("");
    setError("");
    try {
      const res = await apiRequest("/api/auth/settings", {
        method: "PATCH",
        auth: true,
        body: JSON.stringify({ ...profile, language, reduced_motion: reducedMotion }),
      });
      setUser(res.user);
      setMsg("Settings saved successfully.");
    } catch (err) {
      setError(err.message);
    }
  }

  async function changePw(e) {
    e.preventDefault();
    setMsg("");
    setError("");
    try {
      const res = await apiRequest("/api/auth/password", {
        method: "POST",
        auth: true,
        body: JSON.stringify(passwords),
      });
      setPasswords({ current_password: "", new_password: "" });
      setMsg(res.message);
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteAccount() {
    if (!window.confirm("Deactivate your account and disable donor contact sharing?")) return;
    setMsg("");
    setError("");
    try {
      const res = await apiRequest("/api/auth/account", { method: "DELETE", auth: true });
      logout();
      navigate("/");
      alert(res.message);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="glass-panel p-6">
        <span className="badge badge-teal mb-2">Preferences &amp; Privacy</span>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Settings size={22} className="text-rose-400" /> User Settings
        </h1>
      </div>

      {msg && <div className="p-3 rounded-xl bg-teal-950/50 border border-teal-400/40 text-teal-200 text-sm">{msg}</div>}
      {error && <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-sm">{error}</div>}

      {/* Visual & Language Preferences (always usable) */}
      <div className="glass-card space-y-4">
        <h2 className="text-lg font-bold text-white">Interface, Language &amp; Animation</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Language</label>
            <select
              className="select-dark"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              <option value="en">English</option>
              <option value="ta">தமிழ் (Tamil)</option>
            </select>
          </div>
          <label className="flex items-center gap-3 p-3 rounded-xl bg-navy-950/70 border border-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={reducedMotion}
              onChange={(e) => setReducedMotion(e.target.checked)}
            />
            <div>
              <div className="text-sm font-semibold text-white">Reduced-Animation / Lite 3D Mode</div>
              <div className="text-xs text-slate-400">Simplifies 3D canvases for lower-power devices</div>
            </div>
          </label>
        </div>
      </div>

      {!user ? (
        <div className="glass-card text-center space-y-3">
          <p className="text-sm text-slate-300">Sign in to manage profile, password, privacy, and account deletion.</p>
          <Link to="/login" className="btn btn-primary text-xs">Sign In</Link>
        </div>
      ) : (
        <>
          <form onSubmit={saveProfile} className="glass-card space-y-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Shield size={18} className="text-teal-400" /> Profile, Notifications &amp; Privacy
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Full Name</label>
                <input className="input-dark" value={profile.full_name} onChange={(e) => setProfile({ ...profile, full_name: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Mobile</label>
                <input className="input-dark" value={profile.mobile} onChange={(e) => setProfile({ ...profile, mobile: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">City</label>
                <input className="input-dark" value={profile.city} onChange={(e) => setProfile({ ...profile, city: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Blood Group</label>
                <select className="select-dark" value={profile.blood_group} onChange={(e) => setProfile({ ...profile, blood_group: e.target.value })}>
                  {BLOOD_GROUPS.map((bg) => <option key={bg} value={bg}>{bg}</option>)}
                </select>
              </div>
            </div>

            <div className="space-y-2 text-xs text-slate-300">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={profile.notifications_enabled} onChange={(e) => setProfile({ ...profile, notifications_enabled: e.target.checked })} />
                Enable automated emergency &amp; donor match notifications
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={profile.privacy_consent} onChange={(e) => setProfile({ ...profile, privacy_consent: e.target.checked })} />
                Consent to privacy-masked relay donor matching (address &amp; mobile remain private)
              </label>
            </div>

            <button type="submit" className="btn btn-teal text-xs">Save Settings</button>
          </form>

          <form onSubmit={changePw} className="glass-card space-y-3">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Lock size={17} className="text-amber-400" /> Password Management
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="password"
                required
                className="input-dark"
                placeholder="Current password"
                value={passwords.current_password}
                onChange={(e) => setPasswords({ ...passwords, current_password: e.target.value })}
              />
              <input
                type="password"
                required
                minLength={6}
                className="input-dark"
                placeholder="New password (min 6 chars)"
                value={passwords.new_password}
                onChange={(e) => setPasswords({ ...passwords, new_password: e.target.value })}
              />
            </div>
            <button type="submit" className="btn btn-ghost text-xs">Update Password</button>
          </form>

          <div className="glass-card border-rose-500/30 flex items-center justify-between flex-wrap gap-3">
            <div>
              <div className="font-bold text-rose-300 text-sm">Delete / Deactivate Account</div>
              <div className="text-xs text-slate-400">Deactivates your profile and removes you from matching queues.</div>
            </div>
            <button type="button" onClick={deleteAccount} className="btn btn-primary text-xs">
              <Trash2 size={14} /> Deactivate Account
            </button>
          </div>
        </>
      )}
    </div>
  );
}
