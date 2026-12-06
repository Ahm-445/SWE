// Set VITE_API_URL (e.g. in SWE_frontEnd/.env.local) to use a local backend.
export const API_BASE = import.meta.env.VITE_API_URL || "https://swe-78u0.onrender.com/api";

export function getStoredUser() {
  try {
    const saved = localStorage.getItem("user");
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

export async function apiRequest(path, { method = "GET", body } = {}) {
  const token = localStorage.getItem("token");
  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || "حدث خطأ غير متوقع.");
    error.details = data.errors || [];
    throw error;
  }
  return data;
}
