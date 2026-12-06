// Run with: npm test   (node's built-in test runner, no extra packages)
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const parser = require("../src/services/edugateParser");
const { buildSnapshot, isReservedForOthers } = require("../src/services/sectionSnapshot");
const { namesMatch } = require("../src/services/nameMatch");

const fixture = (name) => fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8");
const details = JSON.parse(fixture("details.json"));

test("courseKey matches Edugate and catalogue spellings", () => {
  assert.equal(parser.courseKey("482 هاب"), "هاب 482");
  assert.equal(parser.courseKey("هاب ٤٨٢"), "هاب 482");
  assert.equal(parser.courseKey("هاب 482"), "هاب 482");
  assert.notEqual(parser.courseKey("482 هاب"), parser.courseKey("482 هال"));
});

test("parseClock reads Arabic AM/PM", () => {
  assert.equal(parser.parseClock("08:00 ص"), 480);
  assert.equal(parser.parseClock("01:00 م"), 780);
  assert.equal(parser.parseClock("12:30 م"), 750);
  assert.equal(parser.parseClock("12:00 ص"), 0);
  assert.equal(parser.parseClock("---"), null);
});

test("parseSectionRows reads the real search results table", () => {
  const rows = parser.parseSectionRows(fixture("search-results.html"));
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], {
    index: 0, code: "482 هاب", name: "تفاعلية بين الانسان والحاسب", section: "73341",
    activity: "محاضرة", hours: 3, gender: "ذكر", status: "مفتوحة", campus: "1",
  });
  assert.equal(rows[1].activity, "تمارين");
  assert.equal(rows[1].hours, 0);
  assert.equal(rows[1].index, 1);
});

test("parseSectionDetails: lecture with exam, room and open reservations", () => {
  const d = parser.parseSectionDetails(details.lectureWithRoom);
  assert.equal(d.instructor, null, "'لم يحدد من الكلية' means no instructor yet");
  assert.deepEqual(d.exam, { day: 4, start: 480, end: 660, date: "1449-01-11" });
  assert.deepEqual(d.meetings, [{ days: [1, 3, 5], start: 480, end: 530, room: "0140 04 1 B 024" }]);
  assert.equal(d.reservations.length, 3);
  assert.deepEqual(d.reservations[0], { college: "العلوم", department: "الرياضيات", percent: null });
  assert.deepEqual(d.reservations[1], { college: "الهندسة", department: null, percent: null });
});

test("parseSectionDetails: tutorial has no exam and no reservations", () => {
  const d = parser.parseSectionDetails(details.tutorial);
  assert.equal(d.exam, null);
  assert.deepEqual(d.reservations, []);
  assert.deepEqual(d.meetings, [{ days: [1], start: 780, end: 890, room: "0140 04 1 B 027" }]);
});

test("parseSectionDetails: several meetings, empty rooms", () => {
  const d = parser.parseSectionDetails(details.twoMeetings);
  assert.deepEqual(d.meetings, [
    { days: [2], start: 480, end: 590, room: null },
    { days: [4], start: 540, end: 590, room: null },
  ]);
});

test("parseSectionDetails: reservation percentages and named instructor", () => {
  const reserved = parser.parseSectionDetails(details.reservedPercents);
  assert.deepEqual(reserved.reservations.map((r) => r.percent), [30, 70]);
  assert.equal(reserved.exam.start, 780);

  const swe = parser.parseSectionDetails(details.swePriority);
  assert.equal(swe.instructor, "عبدالعزيز صالح على المصلوخ");
});

test("parseSectionDetails: project section without time or exam", () => {
  const d = parser.parseSectionDetails(details.projectNoTime);
  assert.equal(d.instructor, "ابراهيم خليل ابراهيم ابو نادى");
  assert.equal(d.exam, null);
  assert.deepEqual(d.meetings, []);
});

test("parseSectionDetails rejects an unexpected answer", () => {
  assert.throws(() => parser.parseSectionDetails("busy"));
});

test("groupLinkedSections attaches activities to the lecture before them", () => {
  const row = (section, activity, hours, code = "103 فيز") => ({ code, section, activity, hours });
  const groups = parser.groupLinkedSections([
    row("2046", "محاضرة", 4), row("2050", "عملي", 0), row("2048", "عملي", 0),
    row("2052", "محاضرة", 4), row("2054", "عملي", 0),
    row("32741", "عملي", 2, "444 هاب"),
  ]);
  assert.equal(groups.length, 3);
  assert.deepEqual(groups[0].linked.map((r) => r.section), ["2050", "2048"]);
  assert.equal(groups[2].lead.section, "32741", "a lab with credit hours stands on its own");
});

test("isReservedForOthers", () => {
  assert.equal(isReservedForOthers([]), false);
  assert.equal(isReservedForOthers([{ college: "علوم الحاسب والمعلومات", department: "علوم الحاسب", percent: 70 }]), true);
  assert.equal(isReservedForOthers([{ college: "علوم الحاسب والمعلومات", department: "هندسة البرمجيات", percent: 70 }]), false);
  assert.equal(isReservedForOthers([{ college: "علوم الحاسب والمعلومات", department: null, percent: null }]), false);
});

test("buildSnapshot groups sections per catalogue course", () => {
  const rows = [
    { index: 0, code: "227 عال", name: "نظم التشغيل", section: "1646", activity: "محاضرة", hours: 3, status: "مفتوحة", campus: "1" },
    { index: 1, code: "227 عال", name: "نظم التشغيل", section: "1647", activity: "تمارين", hours: 0, status: "مغلقة", campus: "1" },
    { index: 2, code: "999 زين", name: "ليس في الخطة", section: "1", activity: "محاضرة", hours: 3, status: "مفتوحة", campus: "1" },
  ];
  const snapshot = buildSnapshot({
    term: "الفصل الثاني 1448/1449",
    gender: "male",
    rows,
    details: new Map([[0, details.reservedPercents], [1, details.tutorial]]),
    catalog: [
      { code: "عال ٢٢٧", name: "نظم التشغيل", hours: 3 },
      { code: "هاب ٤٨٨", name: "هندسة النظم المعقدة", hours: 3 },
    ],
    syncedAt: "2026-12-06T00:00:00Z",
  });
  assert.equal(snapshot.courses.length, 1);
  const course = snapshot.courses[0];
  assert.equal(course.code, "عال ٢٢٧");
  assert.equal(course.groups.length, 1);
  const group = course.groups[0];
  assert.equal(group.section, "1646");
  assert.equal(group.reservedForOthers, true);
  assert.equal(group.components[0].activity, "تمارين");
  assert.equal(group.components[0].options[0].status, "closed");
  assert.deepEqual(snapshot.notOffered, ["هاب ٤٨٨"]);
  assert.equal(snapshot.stats.sections, 2);
  assert.equal(snapshot.stats.failed, 0);
});

test("namesMatch links Evaluation names to Edugate names", () => {
  assert.equal(namesMatch("احمد محمد على غنيم", "د. أحمد غنيم"), true);
  assert.equal(namesMatch("احمد محمد على غنيم", "احمد محمد علي غنيم"), true);
  assert.equal(namesMatch("ابراهيم خليل ابراهيم ابو نادى", "إبراهيم أبو نادي"), true);
  assert.equal(namesMatch("احمد محمد على غنيم", "محمد غنيم"), false);
  assert.equal(namesMatch("احمد محمد على غنيم", "أحمد"), false);
});
