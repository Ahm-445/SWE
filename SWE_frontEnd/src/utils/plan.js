import { courses } from "../data/courses";
import { DEFAULT_PLAN, LEVEL_KEYS } from "../data/plan";
import { createPlanRules } from "./planRules";
import { apiRequest } from "./api";

export const planRules = createPlanRules({ courses, levelKeys: LEVEL_KEYS, defaultPlan: DEFAULT_PLAN });

const catalog = new Map(
  courses.map((course) => [
    course.code,
    { ...course, telegramUrl: course.telegram || null, prerequisite: course.prerequisite || null },
  ])
);

export const allCourses = [...catalog.values()];

export function getCourse(code) {
  return catalog.get(code) || null;
}

export function coursesFor(plan, level) {
  return (plan?.[level] || []).map(getCourse).filter(Boolean);
}

export function levelHours(plan, level) {
  return coursesFor(plan, level).reduce((sum, course) => sum + course.hours, 0);
}

// The last plan seen from the server is cached so the dashboard renders it immediately.
const cacheKey = (userId) => `swe_plan_${userId ?? "guest"}`;

export function getCachedPlan(userId) {
  try {
    const saved = JSON.parse(localStorage.getItem(cacheKey(userId)) || "null");
    if (saved?.levels) return { levels: planRules.normalizePlan(saved.levels), isCustom: Boolean(saved.isCustom) };
  } catch {
    // Ignore a broken cache and fall back to the default plan.
  }
  return { levels: planRules.normalizePlan(DEFAULT_PLAN), isCustom: false };
}

function cache(userId, plan) {
  try {
    localStorage.setItem(cacheKey(userId), JSON.stringify(plan));
  } catch {
    // Storage can be full or blocked; the server copy is the source of truth.
  }
  return plan;
}

export function clearCachedPlan(userId) {
  try {
    localStorage.removeItem(cacheKey(userId));
  } catch {
    // Nothing to clear.
  }
}

export async function fetchPlan(userId) {
  return cache(userId, await apiRequest("/plan"));
}

export async function savePlan(userId, levels) {
  return cache(userId, await apiRequest("/plan", { method: "PUT", body: { levels } }));
}

export async function resetPlan(userId) {
  return cache(userId, await apiRequest("/plan", { method: "DELETE" }));
}
