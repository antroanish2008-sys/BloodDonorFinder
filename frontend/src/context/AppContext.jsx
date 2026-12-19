import { createContext, useContext, useEffect, useState } from "react";
import { apiRequest, getUserToken, setAdminToken, setUserToken } from "../api";

const AppContext = createContext(null);

const TRANSLATIONS = {
  en: {
    tagline: "One Connection. One Donation. One Life Saved.",
    findDonor: "Find a Donor",
    becomeDonor: "Become a Donor",
    exploreCity: "Explore Virtual City",
    demoNotice:
      "Fictional Demo Data Notice: Sample donors, hospitals & stocks are for demonstration only. Confirm clinical availability with medical professionals.",
  },
  ta: {
    tagline: "ஒரு இணைப்பு. ஒரு தானம். ஒரு உயிர் காப்பு.",
    findDonor: "நன்கொடையாளரைத் தேடு",
    becomeDonor: "நன்கொடையாளராக இணையுங்கள்",
    exploreCity: "3D மருத்துவ நகரம்",
    demoNotice:
      "மாதிரி தகவல் அறிவிப்பு: இங்கே காட்டப்படும் நன்கொடையாளர் மற்றும் மருத்துவமனை விவரங்கள் சோதனை மாதிரிக்கானவை மட்டுமே.",
  },
};

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [language, setLanguageState] = useState(() => localStorage.getItem("lifelink_lang") || "en");
  const [reducedMotion, setReducedMotionState] = useState(
    () => localStorage.getItem("lifelink_reduced_motion") === "true"
  );
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  async function refreshUser() {
    const token = getUserToken();
    if (!token) {
      setUser(null);
      setAuthLoading(false);
      return;
    }
    try {
      const data = await apiRequest("/api/auth/me", { auth: true });
      setUser(data.user || null);
      if (data.user?.language) setLanguageState(data.user.language);
      if (typeof data.user?.reduced_motion === "boolean") {
        setReducedMotionState(data.user.reduced_motion);
      }
      const notes = await apiRequest("/api/notifications", { auth: true }).catch(() => null);
      if (notes) setUnreadCount(notes.unread_count || 0);
    } catch {
      setUserToken("");
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }

  useEffect(() => {
    refreshUser();
  }, []);

  function setLanguage(lang) {
    setLanguageState(lang);
    localStorage.setItem("lifelink_lang", lang);
  }

  function setReducedMotion(val) {
    setReducedMotionState(val);
    localStorage.setItem("lifelink_reduced_motion", String(val));
  }

  function loginWithSession(token, userObj) {
    setUserToken(token);
    if (userObj?.role === "admin") {
      setAdminToken(token);
    }
    setUser(userObj);
    if (userObj?.language) setLanguage(userObj.language);
    if (typeof userObj?.reduced_motion === "boolean") {
      setReducedMotion(userObj.reduced_motion);
    }
    apiRequest("/api/notifications", { auth: true })
      .then((n) => setUnreadCount(n.unread_count || 0))
      .catch(() => {});
  }

  function logout() {
    setUserToken("");
    setAdminToken("");
    setUser(null);
    setUnreadCount(0);
  }

  function dashboardPathForRole(role) {
    if (role === "donor") return "/dashboard/donor";
    if (role === "hospital") return "/dashboard/hospital";
    if (role === "admin") return "/admin";
    return "/dashboard/user";
  }

  const t = TRANSLATIONS[language] || TRANSLATIONS.en;

  return (
    <AppContext.Provider
      value={{
        user,
        setUser,
        authLoading,
        refreshUser,
        loginWithSession,
        logout,
        dashboardPathForRole,
        language,
        setLanguage,
        reducedMotion,
        setReducedMotion,
        assistantOpen,
        setAssistantOpen,
        unreadCount,
        setUnreadCount,
        t,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
