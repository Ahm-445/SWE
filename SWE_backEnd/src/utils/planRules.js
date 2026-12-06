// Study-plan rules shared by the frontend and the backend.
// The same file lives at SWE_frontEnd/src/utils/planRules.js (ES module) and
// SWE_backEnd/src/utils/planRules.js (CommonJS). Edit both together.

const PREP_YEAR_HOURS = 32; // Levels 1–2, the common first year every SWE student passes.

function parsePrerequisite(text) {
  const parts = String(text || "")
    .split(/[,،]/)
    .map((part) => part.trim())
    .filter(Boolean);
  let minHours = null;
  const codes = [];
  for (const part of parts) {
    const match = part.match(/complete\s+(\d+)\s+hours?/i);
    if (match) minHours = Number(match[1]);
    else codes.push(part);
  }
  return { codes, minHours };
}

function createPlanRules({ courses, levelKeys, defaultPlan }) {
  const byCode = new Map(courses.map((course) => [course.code, course]));
  const prereqs = new Map(courses.map((course) => [course.code, parsePrerequisite(course.prerequisite)]));
  const isIslamic = (code) => byCode.get(code)?.department === "التربية";
  const name = (code) => (byCode.get(code) ? `${code} (${byCode.get(code).name})` : code);
  const defaultLevelOf = new Map(
    levelKeys.flatMap((level) => (defaultPlan[level] || []).map((code) => [code, level]))
  );

  function normalizePlan(plan) {
    return Object.fromEntries(
      levelKeys.map((level) => [level, Array.isArray(plan?.[level]) ? [...plan[level]] : []])
    );
  }

  function structureErrors(plan) {
    const errors = [];
    if (!plan || typeof plan !== "object" || Array.isArray(plan)) {
      return [{ key: "structure", type: "structure", message: "صيغة الخطة غير صحيحة." }];
    }
    for (const key of Object.keys(plan)) {
      if (!levelKeys.includes(key)) {
        errors.push({ key: `level:${key}`, type: "structure", message: `مستوى غير معروف: ${key}` });
      }
    }
    const seen = new Set();
    for (const level of levelKeys) {
      const list = plan[level] ?? [];
      if (!Array.isArray(list)) {
        errors.push({ key: `level:${level}`, type: "structure", message: `قائمة ${level} غير صحيحة.` });
        continue;
      }
      for (const code of list) {
        if (!byCode.has(code)) {
          errors.push({ key: `unknown:${code}`, type: "structure", message: `مادة غير معروفة: ${code}` });
        } else if (seen.has(code)) {
          errors.push({ key: `duplicate:${code}`, type: "duplicate", code, message: `${name(code)} مضافة مسبقاً في الخطة.` });
        }
        seen.add(code);
      }
    }
    return errors;
  }

  // Returns every rule the plan breaks. Each error has a stable key so changes can be diffed.
  function validatePlan(rawPlan) {
    const errors = structureErrors(rawPlan);
    if (errors.some((error) => error.type === "structure")) return errors;
    const plan = normalizePlan(rawPlan);

    const levelOf = new Map();
    levelKeys.forEach((level, index) => plan[level].forEach((code) => levelOf.set(code, index)));

    let hoursBefore = PREP_YEAR_HOURS;
    levelKeys.forEach((level, index) => {
      const islamic = plan[level].filter(isIslamic);
      if (islamic.length > 1) {
        errors.push({
          key: `islamic:${level}`,
          type: "islamic",
          level,
          codes: islamic,
          message: `لا يمكن تسجيل أكثر من مادة دراسات إسلامية في نفس الفصل (${islamic.join("، ")}).`,
        });
      }

      for (const code of plan[level]) {
        const { codes, minHours } = prereqs.get(code);
        for (const required of codes) {
          const requiredIndex = levelOf.get(required);
          if (requiredIndex === undefined || requiredIndex >= index) {
            errors.push({
              key: `prereq:${code}:${required}`,
              type: "prereq",
              code,
              required,
              level,
              message:
                requiredIndex === undefined
                  ? `${name(code)} تتطلب ${name(required)}، وهي غير موجودة في خطتك.`
                  : `${name(code)} تتطلب ${name(required)} في مستوى سابق.`,
            });
          }
        }
        // The official plan schedules some of these courses before 95 hours; it is exempt.
        const isDefaultPlacement = defaultLevelOf.get(code) === level;
        if (minHours && hoursBefore < minHours && !isDefaultPlacement) {
          errors.push({
            key: `hours:${code}`,
            type: "hours",
            code,
            level,
            message: `${name(code)} تتطلب إكمال ${minHours} ساعة، وستكون أكملت ${hoursBefore} ساعة فقط قبل هذا المستوى.`,
          });
        }
      }
      hoursBefore += plan[level].reduce((sum, code) => sum + (byCode.get(code)?.hours || 0), 0);
    });
    return errors;
  }

  // Errors the proposed plan introduces that the current plan does not already have.
  function newErrors(currentPlan, proposedPlan) {
    const existing = new Set(validatePlan(currentPlan).map((error) => error.key));
    return validatePlan(proposedPlan).filter((error) => !existing.has(error.key));
  }

  function addCourse(plan, level, code) {
    const next = normalizePlan(plan);
    next[level] = [...next[level], code];
    return next;
  }

  function removeCourse(plan, level, code) {
    const next = normalizePlan(plan);
    next[level] = next[level].filter((item) => item !== code);
    return next;
  }

  function plannedCodes(plan) {
    return new Set(levelKeys.flatMap((level) => plan?.[level] || []));
  }

  return { validatePlan, newErrors, addCourse, removeCourse, normalizePlan, plannedCodes, parsePrerequisite };
}

module.exports = { PREP_YEAR_HOURS, parsePrerequisite, createPlanRules };
