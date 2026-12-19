const API_BASE = import.meta.env.VITE_API_BASE || "";

export function getAdminToken() {
  return localStorage.getItem("lifelink_admin_token") || "";
}

export function setAdminToken(token) {
  if (token) {
    localStorage.setItem("lifelink_admin_token", token);
  } else {
    localStorage.removeItem("lifelink_admin_token");
  }
}

export function getUserToken() {
  return localStorage.getItem("lifelink_user_token") || "";
}

export function setUserToken(token) {
  if (token) {
    localStorage.setItem("lifelink_user_token", token);
  } else {
    localStorage.removeItem("lifelink_user_token");
  }
}

export async function apiRequest(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (options.admin) {
    const token = getAdminToken() || getUserToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } else if (options.auth) {
    const token = getUserToken() || getAdminToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.fields = data.fields || null;
    err.data = data;
    throw err;
  }
  return data;
}

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];

export function formatTimestamp(isoString) {
  if (!isoString) return "Unavailable";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function formatRelativeFreshness(isoString) {
  if (!isoString) return "No timestamp";
  const diffMs = Date.now() - new Date(isoString).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return "Updated just now";
  if (mins < 60) return `Updated ${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `Updated ${hrs} hr${hrs > 1 ? "s" : ""} ago`;
  const days = Math.floor(hrs / 24);
  return `Updated ${days} day${days > 1 ? "s" : ""} ago`;
}
