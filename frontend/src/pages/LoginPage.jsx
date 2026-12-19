import { useState } from "react";
import { Lock, LogIn, Shield } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../api";
import { useApp } from "../context/AppContext";

const DEMO_ACCOUNTS = [
  { label: "Normal User (Demo)", email: "user@lifelink3d.demo", pw: "DemoUser@2026", role: "user" },
  { label: "Blood Donor (Demo)", email: "donor@lifelink3d.demo", pw: "DemoDonor@2026", role: "donor" },
  { label: "Hospital / Bank (Demo)", email: "hospital@lifelink3d.demo", pw: "DemoHospital@2026", role: "hospital" },
  { label: "Admin (Demo)", email: "admin@lifelink3d.demo", pw: "LifeLink@Admin2026", role: "admin" },
];

export default function LoginPage() {
  const { loginWithSession, dashboardPathForRole } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function doLogin(targetEmail, targetPassword) {
    setError("");
    setLoading(true);
    try {
      const data = await apiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: targetEmail, password: targetPassword }),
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
    <div className="max-w-lg mx-auto space-y-6 py-4">
      <div className="glass-panel p-6 md:p-8 space-y-5">
        <div>
          <span className="badge badge-teal mb-2">Role-Based Access</span>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <LogIn size={22} className="text-rose-400" /> Sign In to LifeLink 3D
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Access your Person, Donor, Hospital/Blood Bank, or Admin dashboard.
          </p>
        </div>

        {error && <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-sm">{error}</div>}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            doLogin(email, password);
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Email</label>
            <input
              type="email"
              required
              className="input-dark"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Password</label>
            <input
              type="password"
              required
              className="input-dark"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
            />
          </div>
          <button type="submit" disabled={loading} className="btn btn-primary w-full">
            <Lock size={16} /> {loading ? "Authenticating..." : "Login"}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-800 space-y-2.5">
          <div className="text-xs font-semibold text-slate-400 uppercase flex items-center gap-1.5">
            <Shield size={13} className="text-teal-400" /> Quick Fictional Demo Logins
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                disabled={loading}
                onClick={() => doLogin(acc.email, acc.pw)}
                className="btn btn-ghost text-xs justify-start py-2"
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>

        <p className="text-xs text-slate-400 text-center">
          New here?{" "}
          <Link to="/register" className="text-teal-300 font-semibold hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
