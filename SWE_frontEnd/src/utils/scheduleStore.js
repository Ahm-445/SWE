// Loading synced sections, saving the builder's inputs, favorites and PNG sharing.
import { apiRequest } from "./api";

const sectionsCache = new Map();

export async function loadSections(gender) {
  if (!sectionsCache.has(gender)) {
    const request = apiRequest(`/schedule/sections?gender=${gender}`).catch((error) => {
      sectionsCache.delete(gender);
      throw error;
    });
    sectionsCache.set(gender, request);
  }
  return sectionsCache.get(gender);
}

const INPUTS_KEY = "swe_schedule_inputs";
const FAVORITES_KEY = "swe_schedule_favorites";
const MAX_FAVORITES = 12;

const read = (key, fallback) => {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "null");
    return value ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the builder still works for this visit.
  }
};

export const loadInputs = () => read(INPUTS_KEY, null);
export const saveInputs = (inputs) => write(INPUTS_KEY, inputs);

export const loadFavorites = () => read(FAVORITES_KEY, []);

// A favorite keeps the inputs plus the exact sections of the schedule on screen.
export function addFavorite({ gender, selected, filters, schedule, term }) {
  const pins = Object.fromEntries(schedule.options.map((option) => [option.course.code, option.id]));
  const favorite = {
    id: `${Date.now()}`,
    savedAt: new Date().toISOString(),
    term,
    gender,
    selected,
    filters,
    pins,
    label: schedule.options.map((option) => option.course.code).join("، "),
  };
  const list = [favorite, ...loadFavorites().filter((item) => JSON.stringify(item.pins) !== JSON.stringify(pins))];
  write(FAVORITES_KEY, list.slice(0, MAX_FAVORITES));
  return favorite;
}

export function removeFavorite(id) {
  write(FAVORITES_KEY, loadFavorites().filter((item) => item.id !== id));
}

export const isFavorite = (schedule) => {
  const pins = JSON.stringify(Object.fromEntries(schedule.options.map((option) => [option.course.code, option.id])));
  return loadFavorites().some((item) => JSON.stringify(item.pins) === pins);
};

// Renders a DOM node to PNG and opens the share sheet, or downloads it where sharing files isn't supported.
export async function shareAsPng(node, fileName = "schedule.png") {
  const { toBlob } = await import("html-to-image");
  const background = getComputedStyle(document.body).backgroundColor || "#faf5ef";
  const blob = await toBlob(node, { pixelRatio: 2, backgroundColor: background, cacheBust: true });
  if (!blob) throw new Error("تعذر إنشاء الصورة.");
  const file = new File([blob], fileName, { type: "image/png" });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "جدولي الدراسي" });
      return "shared";
    } catch (error) {
      if (error?.name === "AbortError") return "cancelled";
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return "downloaded";
}
