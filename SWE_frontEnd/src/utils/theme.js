import { useSyncExternalStore } from "react";

// Theme preference: "light", "dark" or "system" (follow the device). Stored per browser.
const STORAGE_KEY = "swe_theme";
const EVENT = "swe-theme-change";
const media = typeof window !== "undefined" ? window.matchMedia("(prefers-color-scheme: dark)") : null;

export function getThemePreference() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === "light" || saved === "dark" ? saved : "system";
  } catch {
    return "system";
  }
}

export function resolveTheme(preference = getThemePreference()) {
  if (preference === "system") return media?.matches ? "dark" : "light";
  return preference;
}

function applyTheme() {
  document.documentElement.classList.toggle("dark", resolveTheme() === "dark");
}

export function setThemePreference(preference) {
  try {
    if (preference === "system") localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, preference);
  } catch {
    // Storage blocked: the theme still applies for this visit.
  }
  applyTheme();
  window.dispatchEvent(new Event(EVENT));
}

export function initTheme() {
  applyTheme();
  media?.addEventListener("change", () => {
    applyTheme();
    window.dispatchEvent(new Event(EVENT));
  });
  // Keep other tabs in sync.
  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY) {
      applyTheme();
      window.dispatchEvent(new Event(EVENT));
    }
  });
}

function subscribe(callback) {
  window.addEventListener(EVENT, callback);
  return () => window.removeEventListener(EVENT, callback);
}

const snapshot = () => `${getThemePreference()}:${resolveTheme()}`;

export function useTheme() {
  const [preference, resolved] = useSyncExternalStore(subscribe, snapshot).split(":");
  return { preference, resolved, setPreference: setThemePreference };
}
