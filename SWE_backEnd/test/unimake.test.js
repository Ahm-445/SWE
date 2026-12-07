const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");

const { parseRows, pageTree, findElements } = require("../src/services/rsc");
const { parseDoctorPage, parseSubjectPage, relativeDate, toArabicGrade, subjectKey, catalogueCode } = require("../src/services/unimakeParser");
const { classifyReview } = require("../src/services/reviewFilter");
const { summarizeTarget } = require("../src/services/evaluationStats");

const NOW = new Date("2026-12-07T12:00:00Z");
const DAY = 24 * 3600 * 1000;
const doctorHtml = () => zlib.gunzipSync(fs.readFileSync(path.join(__dirname, "fixtures/unimake-doctor.html.gz"))).toString("utf8");
const subjectRsc = () => fs.readFileSync(path.join(__dirname, "fixtures/unimake-subject.rsc"), "utf8");

test("flight rows: JSON rows, text rows measured in bytes, and hints are skipped", () => {
  const text = "جملة عربية";
  const flight = `0:["$L1"]\n:HL["/x"]\n2:I[1,[],"default"]\n1:T${Buffer.byteLength(text).toString(16)},${text}3:{"a":"$$money"}\n`;
  const rows = parseRows(flight);
  assert.equal(rows.get("1"), text);
  assert.deepEqual(rows.get("3"), { a: "$$money" });
  assert.equal(rows.has("2"), false);
  const tree = pageTree(flight);
  assert.ok(tree.some((row) => Array.isArray(row) && row[0] === text));
});

test("doctor page: overall numbers, tags and the latest 100 reviews", () => {
  const page = parseDoctorPage(doctorHtml(), { now: NOW });
  assert.equal(page.externalId, "hzFdGqPERa");
  assert.equal(page.name, "محسن الدنقير");
  assert.equal(page.department, "هندسة البرمجيات");
  assert.equal(page.stats.count, 206);
  assert.equal(Math.round(page.stats.averages.final * 10) / 10, 41.9);
  assert.equal(page.stats.topTags.length, 5);
  assert.equal(page.reviews.length, 100);

  const first = page.reviews.find((review) => review.externalId === "121926");
  assert.deepEqual(first.ratings, { explanation: 100, dealing: 100, grading: 50, attendance: 50 });
  assert.deepEqual(first.tags, ["غير راضي عن التصحيح", "محاضرة طويلة وثقيلة"]);
  assert.match(first.comment, /^عليه حركات/);
  assert.equal(first.course, null);
  assert.equal(first.postedAt.getTime(), NOW.getTime() - 7 * DAY);

  assert.ok(page.reviews.every((review) => Object.keys(review.ratings).length === 4));
  assert.ok(page.reviews.every((review) => review.postedAt instanceof Date));
  assert.ok(page.reviews.some((review) => review.course && /هاب/.test(review.course)));
});

test("course page: difficulty summary and reviews with grade and lecturer", () => {
  const page = parseSubjectPage(subjectRsc(), { now: NOW });
  assert.equal(page.code, "212 عال");
  assert.equal(page.stats.difficulty, "متوسط");
  assert.equal(page.stats.averageGrade, "ج");
  assert.deepEqual(page.stats.distribution, { "سهل جداً": 8.3, "متوسط": 50, "صعب جداً": 25 });
  assert.equal(page.reviews.length, 3);

  const [dropped, liked, empty] = ["1456", "814", "700"].map((id) => page.reviews.find((r) => r.externalId === id));
  assert.equal(dropped.grade, "حذفت المادة");
  assert.equal(dropped.instructor, "فيصل العطوي");
  assert.equal(dropped.difficulty, "صعب جداً");
  assert.equal(liked.grade, "ب+");
  assert.equal(liked.likes, 10);
  assert.equal(liked.comment, "اعشق ذا الماده\nالسلايدات اسطوريه");
  assert.equal(empty.comment, null, "the 'no comment' placeholder is not a comment");
  assert.equal(empty.postedAt.getTime(), NOW.getTime() - 2 * 365 * DAY);
});

test("pages without data are not mistaken for doctors or courses", () => {
  assert.equal(parseDoctorPage("<html><body>404</body></html>"), null);
  assert.equal(parseSubjectPage('0:["$","div",null,{"children":"لا يوجد"}]\n'), null);
});

test("relative dates", () => {
  const ago = (text) => (NOW - relativeDate(text, NOW)) / DAY;
  assert.equal(ago("قبل أسبوع واحد"), 7);
  assert.equal(ago("قبل 3 أسابيع"), 21);
  assert.equal(ago("قبل يومين"), 2);
  assert.equal(ago("قبل ١١ شهرًا"), 330);
  assert.equal(ago("قبل سنة واحدة"), 365);
  assert.equal(ago("قبل 3 سنوات"), 3 * 365);
  assert.equal(ago("قبل ساعتين"), 2 / 24);
  assert.equal(relativeDate("الآن", NOW).getTime(), NOW.getTime());
  assert.equal(relativeDate("شيء آخر", NOW), null);
});

test("course codes and grades between unimake and the catalogue", () => {
  assert.equal(subjectKey("عال ٢١٢"), "212 عال");
  assert.equal(catalogueCode("هاب 312"), "هاب ٣١٢");
  assert.equal(catalogueCode("312 هاب"), "هاب ٣١٢");
  assert.equal(toArabicGrade("A+"), "أ+");
  assert.equal(toArabicGrade("حذفت المادة"), "حذفت المادة");
});

test("review filter drops abuse and adverts, keeps honest criticism", () => {
  const bad = [
    ["الدكتور حمار ما يفهم شي", "insult"],
    ["حماااار", "insult"],
    ["يا حيوان", "insult"],
    ["الله يلعنه", "insult"],
    ["حل واجبات تواصل واتس 0551234567", "advert"],
    ["شوفوا www.example.com", "advert"],
  ];
  for (const [comment, reason] of bad) {
    const verdict = classifyReview({ comment });
    assert.equal(verdict.ok, false, comment);
    assert.ok(verdict.reasons.includes(reason), `${comment}: ${verdict.reasons}`);
  }
  const fine = [
    "الماده صعبه والدكتور شديد بالتصحيح بس شرحه ممتاز",
    "اسوأ تجربة، تصحيحه ظالم ولا انصح فيه",
    "عنده كسل بالرد على الايميلات",
    "علم الحيوان مادة حلوة",
    "",
  ];
  for (const comment of fine) assert.equal(classifyReview({ comment }).ok, true, comment);

  // None of the 100 real comments in the fixture is abusive.
  const page = parseDoctorPage(doctorHtml(), { now: NOW });
  assert.deepEqual(page.reviews.filter((review) => !classifyReview(review).ok).map((review) => review.comment), []);
});

test("stats combine unimake's overall numbers with reviews written on this site", () => {
  const target = {
    source: "unimake",
    externalStats: { count: 3, averages: { explanation: 60, dealing: 60, grading: 60, attendance: 60, final: 60 }, topTags: ["شرح بالأمثلة"] },
  };
  const own = { explanation: 5, dealing: 5, grading: 5, attendance: 5, tags: ["مرن في التعامل"], hidden: false };
  const imported = { explanation: 1, dealing: 1, grading: 1, attendance: 1, tags: [], source: "unimake", hidden: false };
  const stats = summarizeTarget(target, [own, imported, { ...own, hidden: true }]);
  assert.equal(stats.totalRatings, 4); // 3 on unimake + 1 here (the hidden one doesn't count)
  assert.equal(stats.averages.final, 70); // (3 x 60 + 100) / 4
  assert.deepEqual(stats.topTags.slice(0, 2), ["شرح بالأمثلة", "مرن في التعامل"]);

  const plain = summarizeTarget({}, [own]);
  assert.equal(plain.totalRatings, 1);
  assert.equal(plain.averages.final, 100);

  const course = summarizeTarget({ source: "unimake", externalStats: { count: 12, difficulty: "متوسط", averageGrade: "ج", distribution: {} } }, []);
  assert.equal(course.averages.final, null);
  assert.equal(course.difficulty, "متوسط");
  assert.equal(course.totalRatings, 12);
});

test("each review on the doctor page is found once", () => {
  const tree = pageTree(doctorHtml());
  const roots = findElements(tree, (el) => el[2] === "121926");
  assert.equal(roots.length, 1);
});
