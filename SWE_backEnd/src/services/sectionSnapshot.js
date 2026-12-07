// Builds the schedule-builder snapshot from Edugate rows and their section details.
const {
  courseKey,
  parseSectionDetails,
  groupLinkedSections,
} = require("./edugateParser");

const OUR_DEPARTMENT = "هندسة البرمجيات";
const OUR_COLLEGE = "علوم الحاسب والمعلومات";

const statusOf = (text) => (/مغلق/.test(text) ? "closed" : "open");

// A section is reserved for others when it has reservations and none of them covers SWE students.
function isReservedForOthers(reservations) {
  if (!reservations.length) return false;
  return !reservations.some(
    (item) =>
      item.department === OUR_DEPARTMENT ||
      (item.college === OUR_COLLEGE && !item.department)
  );
}

/**
 * @param {object} input
 * @param {string} input.term       e.g. "الفصل الثاني 1448/1449"
 * @param {"male"|"female"} input.gender
 * @param {Array}  input.rows       parseSectionRows() output for the whole search
 * @param {Map<number,string>} input.details  row index -> raw servlet response
 * @param {Array}  input.catalog    [{ code, name, hours }] — only these courses are kept
 */
function buildSnapshot({ term, gender, rows, details, catalog, syncedAt = new Date() }) {
  const catalogByKey = new Map(catalog.map((course) => [courseKey(course.code), course]));
  const rowsByCourse = new Map();
  for (const row of rows) {
    const key = courseKey(row.code);
    if (!catalogByKey.has(key)) continue;
    if (!rowsByCourse.has(key)) rowsByCourse.set(key, []);
    rowsByCourse.get(key).push(row);
  }

  const parse = (row) => {
    const raw = details.get(row.index);
    if (raw === undefined) return null;
    try {
      return parseSectionDetails(raw);
    } catch {
      return null;
    }
  };

  let failed = 0;
  const courses = [];
  for (const [key, courseRows] of rowsByCourse) {
    const course = catalogByKey.get(key);
    const groups = [];

    for (const { lead, linked } of groupLinkedSections(courseRows)) {
      const leadDetails = parse(lead);
      if (!leadDetails) {
        failed += 1;
        continue;
      }

      const components = new Map();
      for (const row of linked) {
        const rowDetails = parse(row);
        if (!rowDetails) {
          failed += 1;
          continue;
        }
        if (!components.has(row.activity)) components.set(row.activity, []);
        components.get(row.activity).push({
          section: row.section,
          activity: row.activity,
          status: statusOf(row.status),
          instructor: rowDetails.instructor,
          meetings: rowDetails.meetings,
        });
      }

      groups.push({
        section: lead.section,
        activity: lead.activity,
        status: statusOf(lead.status),
        instructor: leadDetails.instructor,
        exam: leadDetails.exam,
        meetings: leadDetails.meetings,
        reservations: leadDetails.reservations,
        reservedForOthers: isReservedForOthers(leadDetails.reservations),
        components: [...components.entries()].map(([activity, options]) => ({ activity, options })),
      });
    }

    if (groups.length) {
      courses.push({
        code: course.code,
        name: course.name,
        hours: course.hours,
        edugateName: courseRows[0].name,
        groups,
      });
    }
  }

  const offered = new Set(courses.map((course) => courseKey(course.code)));
  return {
    term,
    gender,
    syncedAt: new Date(syncedAt).toISOString(),
    courses,
    notOffered: catalog.filter((course) => !offered.has(courseKey(course.code))).map((course) => course.code),
    stats: {
      sections: courses.reduce(
        (sum, course) =>
          sum + course.groups.reduce((n, group) => n + 1 + group.components.reduce((m, c) => m + c.options.length, 0), 0),
        0
      ),
      failed,
    },
  };
}

/** Every instructor name in a snapshot (lectures and their linked activities). */
function instructorsIn(snapshot) {
  const names = new Set();
  for (const course of snapshot?.courses || []) {
    for (const group of course.groups || []) {
      if (group.instructor) names.add(group.instructor);
      for (const component of group.components || []) {
        for (const option of component.options || []) if (option.instructor) names.add(option.instructor);
      }
    }
  }
  return [...names];
}

module.exports = { buildSnapshot, isReservedForOthers, instructorsIn };
