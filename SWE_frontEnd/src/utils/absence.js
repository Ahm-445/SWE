// Shared absence helpers used by the Absence page and the dashboard course cards.

export const SEMESTER_WEEKS = 14;
export const ABSENCE_LIMIT = 0.25;
export const WARNING_PERCENT = 15;

export function absenceStorageKey(user) {
  return user?.id ? `swe_absence_courses_${user.id}` : "swe_absence_courses_guest";
}

export function loadAbsenceCourses(user) {
  try {
    const saved = localStorage.getItem(absenceStorageKey(user));
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getAbsenceStats(course) {
  const weeklyHours = (course.lecture || 0) + (course.lab || 0) + (course.tutorial || 0);
  const totalSemesterHours = weeklyHours * SEMESTER_WEEKS;
  const maxAllowedAbsenceHours = Math.floor(totalSemesterHours * ABSENCE_LIMIT);
  const absentHours = course.absentHours || 0;
  const percentage = totalSemesterHours > 0 ? (absentHours / totalSemesterHours) * 100 : 0;
  const remainingHours = Math.max(0, maxAllowedAbsenceHours - absentHours);

  let status = "safe";
  if (absentHours > maxAllowedAbsenceHours) status = "denied";
  else if (percentage >= WARNING_PERCENT) status = "warning";

  return {
    weeklyHours,
    totalSemesterHours,
    maxAllowedAbsenceHours,
    absentHours,
    percentage,
    remainingHours,
    status,
  };
}
