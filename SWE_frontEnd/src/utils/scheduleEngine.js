// Schedule builder logic: section options, conflicts, filters and combination search.
// Pure functions only (no React, no fetch) so they can be tested with `npm test`.
import { parsePrerequisite } from "./planRules.js";

export const DAYS = [
  { id: 1, label: "الأحد" },
  { id: 2, label: "الاثنين" },
  { id: 3, label: "الثلاثاء" },
  { id: 4, label: "الأربعاء" },
  { id: 5, label: "الخميس" },
];

export const DEFAULT_FILTERS = {
  daysOff: [],
  openOnly: false,
  hideReserved: false,
  noGaps: false,
  start: 8 * 60,
  end: 18 * 60,
  minRating: 0,
  excludedInstructors: {}, // { [courseCode]: [instructor names] }
};

// Fixed colours (not theme tokens) so course blocks read the same in light, dark and the shared PNG.
export const COURSE_COLORS = ["#f3a43b", "#f0a0ae", "#4aa3cf", "#b5c947", "#a78bfa", "#5cc9b0", "#f6c85f", "#e98b6d", "#7fb3f5", "#d4a373"];
export const colorFor = (index) => COURSE_COLORS[index % COURSE_COLORS.length];

export const MAX_RESULTS = 500; // shown to the student, best first
const MAX_COLLECTED = 5000; // gathered before ranking, so "best first" looks past the first matches
const SEARCH_LIMIT = 200000; // combinations examined before giving up on finding more
const ALLOWED_GAP = 10; // minutes between classes that still count as back-to-back

export const formatTime = (minutes) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const hour12 = ((h + 11) % 12) + 1;
  return `${String(hour12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};

const toWestern = (text = "") => String(text).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
export const codeKey = (code = "") => {
  const western = toWestern(code);
  const number = (western.match(/\d+/) || [""])[0];
  return `${western.replace(/\d+/g, "").replace(/\s+/g, " ").trim()} ${number}`.trim();
};

// ---------------------------------------------------------------- selection rules

const isIslamic = (course) => course?.department === "التربية";

/**
 * Checks adding `code` to the selected courses. Returns [] when allowed, or messages:
 * a course and its prerequisite can't be taken in the same semester, and at most one
 * Islamic studies course per semester (same rule as the study plan).
 */
export function selectionProblems(code, selectedCodes, catalog) {
  const byKey = new Map(catalog.map((course) => [codeKey(course.code), course]));
  const course = byKey.get(codeKey(code));
  if (!course) return ["المادة غير موجودة في الخطة."];
  const selected = selectedCodes.map((c) => byKey.get(codeKey(c))).filter(Boolean);
  const problems = [];

  if (selected.some((other) => codeKey(other.code) === codeKey(code))) {
    problems.push(`${code} مضافة مسبقاً.`);
  }

  const requires = (a, b) => parsePrerequisite(a.prerequisite).codes.some((p) => codeKey(p) === codeKey(b.code));
  for (const other of selected) {
    if (requires(course, other)) {
      problems.push(`لا يمكن تسجيل ${course.code} مع ${other.code} في نفس الفصل لأن ${other.code} متطلب سابق لها.`);
    } else if (requires(other, course)) {
      problems.push(`لا يمكن تسجيل ${course.code} مع ${other.code} في نفس الفصل لأن ${course.code} متطلب سابق لـ ${other.code}.`);
    }
  }

  if (isIslamic(course)) {
    const islamic = selected.find(isIslamic);
    if (islamic) problems.push(`لا يمكن تسجيل أكثر من مادة دراسات إسلامية في نفس الفصل (${islamic.code}).`);
  }
  return problems;
}

// ---------------------------------------------------------------- options

const flatSlots = (meetings) =>
  meetings.flatMap((meeting) => meeting.days.map((day) => ({ day, start: meeting.start, end: meeting.end, room: meeting.room })));

/**
 * Every way to take one course: a lecture group plus one section of each linked activity.
 * Each option: { course, group, parts: [section...], slots, exam, instructors, open, reserved }
 */
export function expandOptions(course) {
  const options = [];
  for (const group of course.groups) {
    let combos = [[]];
    for (const component of group.components) {
      combos = combos.flatMap((chosen) => component.options.map((option) => [...chosen, option]));
    }
    for (const linked of combos) {
      const parts = [
        { section: group.section, activity: group.activity, status: group.status, instructor: group.instructor, meetings: group.meetings },
        ...linked,
      ];
      options.push({
        id: parts.map((part) => part.section).join("+"),
        course,
        group,
        parts,
        slots: parts.flatMap((part) => flatSlots(part.meetings).map((slot) => ({ ...slot, part }))),
        exam: group.exam,
        open: parts.every((part) => part.status === "open"),
        reserved: Boolean(group.reservedForOthers),
        instructor: group.instructor,
      });
    }
  }
  return options;
}

const overlaps = (a, b) => a.day === b.day && a.start < b.end && b.start < a.end;

export const optionsConflict = (a, b) => a.slots.some((slot) => b.slots.some((other) => overlaps(slot, other)));

export const examsConflict = (a, b) =>
  Boolean(a.exam && b.exam && a.exam.date === b.exam.date && a.exam.start < b.exam.end && b.exam.start < a.exam.end);

// ---------------------------------------------------------------- filters

export function filterReason(option, filters, ratings = {}) {
  if (filters.openOnly && !option.open) return "closed";
  if (filters.hideReserved && option.reserved) return "reserved";
  const excluded = filters.excludedInstructors?.[option.course.code] || [];
  if (excluded.includes(option.instructor || "")) return "instructor";
  if (filters.minRating > 0 && option.instructor) {
    const rating = ratings[option.instructor];
    if (rating && rating.score < filters.minRating) return "rating";
  }
  for (const slot of option.slots) {
    if (filters.daysOff.includes(slot.day)) return "dayOff";
    if (slot.start < filters.start || slot.end > filters.end) return "time";
  }
  return null;
}

const REASON_TEXT = {
  closed: "كل شعبها مغلقة",
  reserved: "كل شعبها محجوزة لأقسام أخرى",
  instructor: "استبعدت كل محاضريها",
  rating: "تقييم محاضريها أقل من الحد الأدنى",
  dayOff: "كل شعبها في أيام الإجازة التي اخترتها",
  time: "كل شعبها خارج وقت البداية والنهاية",
};

// ---------------------------------------------------------------- search

function dayGaps(slots) {
  const byDay = new Map();
  for (const slot of slots) {
    if (!byDay.has(slot.day)) byDay.set(slot.day, []);
    byDay.get(slot.day).push(slot);
  }
  let gaps = 0;
  let maxGap = 0;
  for (const list of byDay.values()) {
    list.sort((a, b) => a.start - b.start);
    for (let i = 1; i < list.length; i += 1) {
      const gap = list[i].start - list[i - 1].end;
      if (gap > ALLOWED_GAP) {
        gaps += gap;
        maxGap = Math.max(maxGap, gap);
      }
    }
  }
  return { days: byDay.size, gaps, maxGap };
}

export function scheduleStats(options) {
  const slots = options.flatMap((option) => option.slots);
  const { days, gaps } = dayGaps(slots);
  const hours = options.reduce((sum, option) => sum + (Number(option.course.hours) || 0), 0);
  const contact = Math.round(slots.reduce((sum, slot) => sum + (slot.end - slot.start + 10), 0) / 60);
  const earliest = slots.length ? Math.min(...slots.map((s) => s.start)) : null;
  const latest = slots.length ? Math.max(...slots.map((s) => s.end)) : null;
  // 0–100: fewer days on campus and fewer idle gaps score higher.
  const score = Math.max(0, Math.round(100 - Math.max(0, days - 3) * 12 - gaps / 6));
  return { hours, contact, days, gaps, earliest, latest, score };
}

const examKey = (option) => (option.exam ? `${option.exam.date} ${option.exam.start}-${option.exam.end}` : "none");

// Sections without class times (projects, training, some Islamic courses) can't clash in the
// week, so one per final-exam slot is enough for the search; the student picks the exact
// section afterwards (see untimedChoices). Open sections are preferred as the stand-in.
function collapseUntimed(options) {
  if (!options.length || options.some((option) => option.slots.length)) return options;
  const bySlot = new Map();
  for (const option of options) {
    const key = examKey(option);
    if (!bySlot.has(key) || (!bySlot.get(key).open && option.open)) bySlot.set(key, option);
  }
  return [...bySlot.values()];
}

export const isUntimed = (course) => course.groups.every((group) => !group.meetings.length && group.components.every((c) => c.options.every((o) => !o.meetings.length)));

/** Sections a student can swap to for an untimed course without changing anything else. */
export function untimedChoices(course, chosen, { filters = DEFAULT_FILTERS, ratings = {} } = {}) {
  return expandOptions(course).filter(
    (option) => examKey(option) === examKey(chosen) && !filterReason(option, filters, ratings)
  );
}

/**
 * Finds valid schedules.
 * @returns {{ schedules: Array<{options, stats}>, problems: string[], truncated: boolean }}
 */
export function buildSchedules(courses, { filters = DEFAULT_FILTERS, pins = {}, ratings = {} } = {}) {
  const problems = [];
  const candidates = [];

  for (const course of courses) {
    const all = expandOptions(course);
    const pinned = pins[course.code];
    const pool = pinned ? all.filter((option) => option.id === pinned) : all;
    const reasons = {};
    const kept = pool.filter((option) => {
      const reason = filterReason(option, filters, ratings);
      if (reason) reasons[reason] = (reasons[reason] || 0) + 1;
      return !reason;
    });
    if (!kept.length) {
      const main = Object.entries(reasons).sort((a, b) => b[1] - a[1])[0];
      problems.push(
        pinned
          ? `الشعبة المثبتة لمادة ${course.code} لا تطابق الفلاتر الحالية.`
          : `لا توجد شعبة متاحة لمادة ${course.code}${main ? `: ${REASON_TEXT[main[0]]}` : ""}.`
      );
    }
    candidates.push({ course, options: pinned ? kept : collapseUntimed(kept) });
  }
  if (problems.length) return { schedules: [], problems, truncated: false };

  // Pairs of courses that can never fit together explain an empty result best.
  for (let i = 0; i < candidates.length; i += 1) {
    for (let j = i + 1; j < candidates.length; j += 1) {
      const a = candidates[i];
      const b = candidates[j];
      let timeOk = false;
      let examOk = false;
      for (const x of a.options) {
        for (const y of b.options) {
          const t = !optionsConflict(x, y);
          const e = !examsConflict(x, y);
          if (t) timeOk = true;
          if (e) examOk = true;
          if (t && e) break;
        }
        if (timeOk && examOk) break;
      }
      if (!timeOk) problems.push(`كل شعب ${a.course.code} تتعارض في الوقت مع كل شعب ${b.course.code}.`);
      else if (!examOk) problems.push(`الاختبار النهائي لـ ${a.course.code} يتعارض مع الاختبار النهائي لـ ${b.course.code}.`);
    }
  }
  if (problems.length) return { schedules: [], problems, truncated: false };

  // Fewest options first keeps the search small.
  const order = [...candidates].sort((a, b) => a.options.length - b.options.length);
  const results = [];
  const chosen = [];
  let examined = 0;
  let truncated = false;

  const fits = (option) => chosen.every((other) => !optionsConflict(option, other) && !examsConflict(option, other));

  (function search(depth) {
    if (truncated) return;
    if (depth === order.length) {
      const stats = scheduleStats(chosen);
      if (filters.noGaps && stats.gaps > 0) return;
      results.push({ options: [...chosen], stats });
      if (results.length >= MAX_COLLECTED) truncated = true;
      return;
    }
    for (const option of order[depth].options) {
      examined += 1;
      if (examined > SEARCH_LIMIT) {
        truncated = true;
        return;
      }
      if (!fits(option)) continue;
      chosen.push(option);
      search(depth + 1);
      chosen.pop();
      if (truncated) return;
    }
  })(0);

  if (!results.length) {
    problems.push(
      filters.noGaps
        ? "لا يوجد جدول بدون فراغات بين المحاضرات. جرّب إلغاء خيار «بدون بريكات»."
        : "لا يوجد جدول يجمع كل المواد بدون تعارض في المحاضرات أو الاختبارات النهائية. جرّب حذف مادة أو تخفيف الفلاتر."
    );
  }

  // Keep the course order the student chose, and show the most compact schedules first.
  const position = new Map(courses.map((course, index) => [course.code, index]));
  for (const result of results) result.options.sort((a, b) => position.get(a.course.code) - position.get(b.course.code));
  results.sort((a, b) => b.stats.score - a.stats.score || a.stats.days - b.stats.days || a.stats.gaps - b.stats.gaps);
  if (results.length > MAX_RESULTS) truncated = true;
  return { schedules: results.slice(0, MAX_RESULTS), problems, truncated };
}
