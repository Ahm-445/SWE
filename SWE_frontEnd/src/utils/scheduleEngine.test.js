// Run with: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { courses as catalog } from "../data/courses.js";
import {
  buildSchedules,
  untimedChoices,
  isUntimed,
  expandOptions,
  selectionProblems,
  DEFAULT_FILTERS,
  formatTime,
} from "./scheduleEngine.js";

const meeting = (days, start, end) => ({ days, start, end, room: null });
const lecture = (section, meetings, extra = {}) => ({
  section, activity: "محاضرة", status: "open", instructor: null, exam: null,
  meetings, reservations: [], reservedForOthers: false, components: [], ...extra,
});
const course = (code, groups, hours = 3) => ({ code, name: code, hours, groups });

test("expandOptions picks one section per linked activity", () => {
  const physics = course("فيز ١٠٣", [
    lecture("2046", [meeting([1, 3, 5], 480, 530)], {
      components: [{ activity: "عملي", options: [
        { section: "2050", activity: "عملي", status: "open", meetings: [meeting([1], 780, 890)] },
        { section: "2048", activity: "عملي", status: "closed", meetings: [meeting([1], 780, 890)] },
      ] }],
    }),
  ], 4);
  const options = expandOptions(physics);
  assert.deepEqual(options.map((o) => o.id), ["2046+2050", "2046+2048"]);
  assert.equal(options[0].open, true);
  assert.equal(options[1].open, false);
  assert.equal(options[0].slots.length, 4);
});

test("buildSchedules avoids time conflicts and ranks compact schedules first", () => {
  const a = course("A 1", [lecture("1", [meeting([1, 3], 480, 530)]), lecture("2", [meeting([2, 4], 480, 530)])]);
  const b = course("B 1", [lecture("3", [meeting([1, 3], 480, 530)]), lecture("4", [meeting([1, 3], 540, 590)])]);
  const { schedules, problems } = buildSchedules([a, b]);
  assert.deepEqual(problems, []);
  const ids = schedules.map((s) => s.options.map((o) => o.id).join(","));
  assert.ok(!ids.includes("1,3"), "1 and 3 meet at the same time");
  assert.equal(ids[0], "1,4", "two days on campus beats four");
  assert.equal(schedules.length, 3);
});

test("final exam clashes are rejected", () => {
  const exam = { day: 4, start: 480, end: 660, date: "1449-01-11" };
  const a = course("A 1", [lecture("1", [meeting([1], 480, 530)], { exam })]);
  const b = course("B 1", [lecture("2", [meeting([2], 480, 530)], { exam: { ...exam, start: 600, end: 780 } })]);
  const { schedules, problems } = buildSchedules([a, b]);
  assert.equal(schedules.length, 0);
  assert.match(problems[0], /الاختبار النهائي/);

  const c = course("C 1", [lecture("3", [meeting([2], 480, 530)], { exam: { ...exam, date: "1449-01-12" } })]);
  assert.equal(buildSchedules([a, c]).schedules.length, 1, "different day is fine");
});

test("empty results explain why", () => {
  const a = course("A 1", [lecture("1", [meeting([1], 480, 530)])]);
  const b = course("B 1", [lecture("2", [meeting([1], 500, 560)])]);
  assert.match(buildSchedules([a, b]).problems[0], /تتعارض في الوقت/);

  const closed = course("C 1", [lecture("3", [meeting([2], 480, 530)], { status: "closed" })]);
  const r = buildSchedules([closed], { filters: { ...DEFAULT_FILTERS, openOnly: true } });
  assert.match(r.problems[0], /مغلقة/);
});

test("filters: days off, time window, reserved, instructors, rating, no gaps", () => {
  const a = course("A 1", [
    lecture("1", [meeting([1], 480, 530)], { instructor: "د س" }),
    lecture("2", [meeting([2], 480, 530)], { instructor: "د ص", reservedForOthers: true }),
    lecture("3", [meeting([3], 1080, 1130)], { instructor: "د ع" }),
  ]);
  const ids = (filters, ratings) => buildSchedules([a], { filters: { ...DEFAULT_FILTERS, ...filters }, ratings }).schedules.map((s) => s.options[0].id).sort();
  assert.deepEqual(ids({}), ["1", "2"], "section 3 (6–6:50pm) is outside the default 8am–6pm window");
  assert.deepEqual(ids({ daysOff: [1] }), ["2"]);
  assert.deepEqual(ids({ hideReserved: true }), ["1"]);
  assert.deepEqual(ids({ excludedInstructors: { "A 1": ["د س"] } }), ["2"]);
  assert.deepEqual(ids({ minRating: 60 }, { "د س": { score: 40 } }), ["2"], "unrated instructors are kept");
  assert.deepEqual(ids({ start: 480, end: 1140 }), ["1", "2", "3"]);

  const b = course("B 1", [lecture("4", [meeting([1], 660, 710)]), lecture("5", [meeting([1], 540, 590)])]);
  const compact = buildSchedules([a, b], { filters: { ...DEFAULT_FILTERS, noGaps: true, daysOff: [2, 3] } }).schedules;
  assert.deepEqual(compact.map((s) => s.options.map((o) => o.id).join(",")), ["1,5"]);
});

test("pins keep a chosen section", () => {
  const a = course("A 1", [lecture("1", [meeting([1], 480, 530)]), lecture("2", [meeting([2], 480, 530)])]);
  const { schedules } = buildSchedules([a], { pins: { "A 1": "2" } });
  assert.deepEqual(schedules.map((s) => s.options[0].id), ["2"]);
});

test("selection rules: prerequisites in the same semester and one Islamic course", () => {
  assert.deepEqual(selectionProblems("هاب ٣١٢", ["عال ١١٣"], catalog).length, 1, "312 needs 113");
  assert.match(selectionProblems("عال ١١٣", ["هاب ٣١٢"], catalog)[0], /متطلب سابق/);
  assert.deepEqual(selectionProblems("هاب ٣٨١", ["عال ١١٣"], catalog), []);
  assert.match(selectionProblems("قرأ ١٠٠", ["سلم ١٠٧"], catalog)[0], /دراسات إسلامية/);
  assert.match(selectionProblems("سلم ١٠٧", ["سلم ١٠٧"], catalog)[0], /مضافة مسبقاً/);
});

test("formatTime", () => {
  assert.equal(formatTime(480), "08:00 am");
  assert.equal(formatTime(780), "01:00 pm");
  assert.equal(formatTime(720), "12:00 pm");
});

test("courses without class times don't multiply schedules but still check exams", () => {
  const exam = { day: 1, start: 480, end: 540, date: "1449-01-01" };
  const project = course("هاب ٤٩٧", Array.from({ length: 21 }, (_, i) =>
    lecture(String(2000 + i), [], { activity: "مشروع", instructor: `مشرف ${i}` })));
  const islamic = course("سلم ١٠٠", [lecture("2447", [], { exam }), lecture("2575", [], { exam })], 2);
  const timed = course("A 1", [lecture("1", [meeting([1], 480, 530)]), lecture("2", [meeting([2], 480, 530)])]);
  assert.ok(isUntimed(project));

  const { schedules } = buildSchedules([timed, project, islamic]);
  assert.equal(schedules.length, 2, "only the timed course varies");
  const chosen = schedules[0].options.find((o) => o.course.code === "هاب ٤٩٧");
  assert.equal(untimedChoices(project, chosen).length, 21, "every project section can be picked");

  const clashing = course("B 1", [lecture("3", [meeting([3], 480, 530)], { exam: { ...exam, start: 500, end: 560 } })]);
  assert.match(buildSchedules([islamic, clashing]).problems[0], /الاختبار النهائي/);

  const pinned = buildSchedules([timed, project], { pins: { "هاب ٤٩٧": "2005" } });
  assert.ok(pinned.schedules.every((s) => s.options.some((o) => o.id === "2005")));
});
