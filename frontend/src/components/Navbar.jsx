import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Bell,
  Building2,
  Calendar,
  Droplets,
  Globe,
  HeartHandshake,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  Mic,
  Play,
  Search,
  Settings,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { apiRequest } from "../api";
import { useApp } from "../context/AppContext";

export default function Navbar() {
  const {
    user,
    logout,
    dashboardPathForRole,
    language,
    setLanguage,
    reducedMotion,
    setReducedMotion,
    setAssistantOpen,
    unreadCount,
    setUnreadCount,
    t,
  } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const isHome = location.pathname === "/";
  const [notifOpen, setNotifOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);

  const menuItems = [
    { label: "3D Virtual Medical City", sub: "Interactive campus hub", icon: Sparkles, to: "/", color: "text-teal-300" },
    { label: "Donor Centre", sub: "Smart AI donor matching", icon: Search, to: "/search", color: "text-teal-400" },
    { label: "Emergency Hospital", sub: "Submit urgent blood request", icon: AlertTriangle, to: "/emergency", color: "text-rose-400" },
    { label: "Blood Bank", sub: "Stock & cryo inventory", icon: Building2, to: "/search?tab=banks", color: "text-blue-400" },
    { label: "AI Voice Centre", sub: "English & Tamil voice AI", icon: Mic, action: () => setAssistantOpen(true), color: "text-violet-400" },
    { label: "Awareness Centre", sub: "8 blood groups & 3D RBCs", icon: HeartPulse, to: "/awareness", color: "text-amber-300" },
    { label: "Track Request", sub: "Live emergency status", icon: Activity, to: "/track", color: "text-rose-300" },
    { label: "Donation Camps", sub: "Upcoming blood drives", icon: Calendar, to: "/camps", color: "text-sky-300" },
    { label: "Donor Opt-In", sub: "Backup donor chain", icon: HeartHandshake, to: "/donate", color: "text-emerald-300" },
    { label: "All Services", sub: "Platform overview", icon: LayoutDashboard, to: "/services", color: "text-slate-300" },
  ];

  async function loadNotifications() {
    if (!user) return;
    try {
      const data = await apiRequest("/api/notifications", { auth: true });
      setNotifications(data.notifications || []);
      setUnreadCount(data.unread_count || 0);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    if (user) loadNotifications();
  }, [user]);

  async function markRead(id) {
    try {
      await apiRequest(`/api/notifications/${id}/read`, { method: "POST", auth: true });
      loadNotifications();
    } catch {
      // ignore
    }
  }

  return (
    <>
      <div className="status-ribbon">
        <div className="container flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <span className="status-dot" />
            <span className="font-semibold text-teal-300">LifeLink 3D</span>
            <span className="text-slate-400 hidden md:inline">&bull; {t.demoNotice}</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setLanguage(language === "en" ? "ta" : "en")}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 text-slate-200 border border-slate-700"
              title="Switch English / Tamil"
            >
              <Globe size={12} className="text-teal-400" />
              {language === "en" ? "EN / தமிழ்" : "தமிழ் / EN"}
            </button>
            <button
              type="button"
              onClick={() => setReducedMotion(!reducedMotion)}
              className={`flex items-center gap-1 px-2 py-0.5 rounded border ${
                reducedMotion
                  ? "bg-teal-500/20 border-teal-400/50 text-teal-200"
                  : "bg-white/5 border-slate-700 text-slate-300"
              }`}
              title="Toggle Low-Animation / Lite Mode"
            >
              <Zap size={12} />
              {reducedMotion ? "Lite Mode ON" : "3D Mode ON"}
            </button>
          </div>
        </div>
      </div>

      <header className="navbar">
        <div className="container py-3 flex items-center justify-between gap-3">
          <NavLink to="/" className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-600 to-rose-900 border border-rose-400/40 flex items-center justify-center shadow-[0_0_20px_rgba(225,29,72,0.4)]">
              <Droplets size={19} className="text-white" />
            </div>
            <div>
              <div className="font-display font-bold text-lg text-white leading-none">
                LifeLink <span className="text-rose-400">3D</span>
              </div>
              <div className="text-[11px] text-teal-300/90 font-medium">Virtual Medical City</div>
            </div>
          </NavLink>

          {/* Clean Navbar with optional Back to 3D City + Live Demo + Menu Dropdown */}
          <div className="flex items-center gap-2 relative">
            {!isHome && (
              <NavLink to="/" className="btn btn-teal text-xs py-1.5 px-3">
                <ArrowLeft size={14} /> Back to 3D City
              </NavLink>
            )}

            <NavLink
              to="/live-demo"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold tracking-wide text-white bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 border border-teal-200/50 shadow-[0_0_20px_rgba(20,184,166,0.55)] hover:shadow-[0_0_28px_rgba(45,212,191,0.8)] hover:scale-[1.04] transition-all"
            >
              <span className="w-2 h-2 rounded-full bg-white animate-pulse shadow-[0_0_8px_#fff]" />
              <Play size={13} className="fill-white" />
              <span>Live Demo</span>
            </NavLink>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(!menuOpen);
                setNotifOpen(false);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold tracking-wide text-white border transition-all hover:scale-[1.04] ${
                menuOpen
                  ? "bg-gradient-to-r from-rose-700 to-pink-700 border-rose-300 shadow-[0_0_26px_rgba(225,29,72,0.75)]"
                  : "bg-gradient-to-r from-rose-600 via-red-600 to-pink-600 border-rose-300/60 shadow-[0_0_20px_rgba(225,29,72,0.5)] hover:shadow-[0_0_28px_rgba(244,63,94,0.78)]"
              }`}
              aria-expanded={menuOpen}
              aria-label="Open modules menu"
            >
              {menuOpen ? <X size={15} /> : <Menu size={15} />}
              <span>Menu</span>
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-14 w-[540px] max-w-[92vw] rounded-3xl p-5 z-50 bg-[#0d1226]/95 backdrop-blur-2xl border border-rose-400/40 shadow-[0_25px_70px_rgba(0,0,0,0.75),0_0_40px_rgba(225,29,72,0.25)]">
                <div className="flex items-center justify-between pb-3 mb-3.5 border-b border-slate-700/70">
                  <div>
                    <div className="text-sm font-display font-bold text-white uppercase tracking-wider flex items-center gap-2">
                      <Sparkles size={15} className="text-rose-400" /> LifeLink 3D Modules
                    </div>
                    <div className="text-xs text-teal-300/90 mt-0.5">
                      Choose any service or explore via the 3D Virtual Medical City
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMenuOpen(false)}
                    className="p-2 rounded-xl bg-white/5 hover:bg-rose-600/30 border border-slate-700 text-slate-300 hover:text-white transition-all"
                    aria-label="Close menu"
                  >
                    <X size={16} />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[70vh] overflow-y-auto pr-1">
                  {menuItems.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        if (item.action) {
                          item.action();
                        } else if (item.to) {
                          navigate(item.to);
                        }
                      }}
                      className="group flex items-center gap-3.5 w-full text-left p-3.5 rounded-2xl bg-white/[0.04] hover:bg-gradient-to-br hover:from-rose-600/20 hover:to-teal-500/15 border border-slate-700/60 hover:border-rose-400/50 transition-all hover:scale-[1.02] hover:shadow-[0_8px_24px_rgba(225,29,72,0.2)]"
                    >
                      <div className="w-11 h-11 rounded-xl bg-slate-900/90 border border-slate-700/80 group-hover:border-teal-400/50 flex items-center justify-center shrink-0 shadow-inner">
                        <item.icon size={20} className={item.color} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">{item.label}</div>
                        <div className="text-xs text-slate-400 group-hover:text-slate-200 truncate mt-0.5">
                          {item.sub}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {user ? (
              <div className="flex items-center gap-2 relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(!notifOpen);
                    loadNotifications();
                  }}
                  className="relative p-2 rounded-xl bg-white/5 border border-slate-700 hover:border-rose-400/50 text-slate-200"
                  aria-label="Notifications"
                >
                  <Bell size={16} />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-[10px] font-bold flex items-center justify-center text-white">
                      {unreadCount}
                    </span>
                  )}
                </button>

                <NavLink
                  to={dashboardPathForRole(user.role)}
                  className="btn btn-ghost text-xs py-1.5 px-3"
                >
                  <LayoutDashboard size={14} /> Dashboard
                </NavLink>
                <NavLink
                  to="/settings"
                  className="p-2 rounded-xl bg-white/5 border border-slate-700 text-slate-200 hover:text-white"
                  title="Settings"
                >
                  <Settings size={16} />
                </NavLink>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    navigate("/");
                  }}
                  className="p-2 rounded-xl bg-white/5 border border-slate-700 text-slate-300 hover:text-rose-300"
                  title="Logout"
                >
                  <LogOut size={16} />
                </button>

                {notifOpen && (
                  <div className="absolute right-0 top-12 w-80 glass-panel p-3 z-50 border border-slate-700">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-xs font-bold text-white uppercase tracking-wider">Notifications</span>
                      <button type="button" onClick={() => setNotifOpen(false)} className="text-slate-400 hover:text-white">
                        <X size={14} />
                      </button>
                    </div>
                    <div className="max-h-64 overflow-y-auto space-y-2">
                      {notifications.length === 0 ? (
                        <p className="text-xs text-slate-400 py-2">No notifications yet.</p>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n.notification_id}
                            onClick={() => markRead(n.notification_id)}
                            className={`p-2 rounded-lg border text-xs cursor-pointer ${
                              n.is_read
                                ? "bg-slate-900/50 border-slate-800 text-slate-400"
                                : "bg-rose-950/30 border-rose-500/40 text-slate-100"
                            }`}
                          >
                            <div className="font-semibold">{n.title}</div>
                            <div className="text-[11px] mt-0.5 opacity-85">{n.message}</div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                <NavLink to="/login" className="btn btn-ghost text-xs py-1.5 px-3">Login</NavLink>
                <NavLink to="/register" className="btn btn-primary text-xs py-1.5 px-3">Register</NavLink>
              </>
            )}
          </div>
        </div>
      </header>
    </>
  );
}
