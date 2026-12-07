// Reads lecturer and course rating pages from unimake.xyz.
// Lecturer page: /ratings/doctor/<id>   (or /ratings/doctor/!<name> to look a lecturer up by name)
// Course page:   /ratings/subject/<number> <prefix>   e.g. "212 عال"
const { pageTree, findElements, findObjects, textOf, propsOf, classOf, isElement } = require("./rsc");
const { courseKey, toArabicDigits } = require("./edugateParser");

// "عال ٢١٢" -> "212 عال" (how unimake names course pages)
const subjectKey = (code) => {
  const [prefix, number] = courseKey(code).split(" ");
  return `${number} ${prefix}`;
};
// "هاب 312" / "312 هاب" / "هاب ٣١٢" -> "هاب ٣١٢" (how the catalogue writes codes)
const catalogueCode = (code) => (code ? toArabicDigits(courseKey(code)) : null);

const CRITERIA = { "الشرح": "explanation", "التعامل": "dealing", "الدرجات": "grading", "التحضير": "attendance" };
const DIFFICULTIES = ["سهل جداً", "سهل", "متوسط", "صعب", "صعب جداً"];
const NO_COURSE = "بدون مادة";
const NO_COMMENT = "بدون تعليق";

const clean = (text) => String(text || "").replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").trim();
const squash = (text) => clean(text).replace(/\s+/g, " ");

// unimake writes grades in Latin letters; the Evaluation page uses Arabic ones.
const GRADE_MAP = { "A+": "أ+", A: "أ", "B+": "ب+", B: "ب", "C+": "ج+", C: "ج", "D+": "د+", D: "د", F: "هـ" };
const toArabicGrade = (grade) => {
  const value = squash(grade);
  if (!value) return null;
  return GRADE_MAP[value.toUpperCase()] || value;
};

// ---------------------------------------------------------------------------
// Relative dates: "قبل 3 أسابيع", "قبل أسبوع واحد", "قبل يومين", "قبل 11 شهرًا"
// ---------------------------------------------------------------------------
const MINUTE = 60 * 1000;
const UNITS = [
  [/^(ثاني|ثوان)/, 1000],
  [/^دقيق|^دقائق/, MINUTE],
  [/^ساع/, 60 * MINUTE],
  [/^(يوم|ايام)/, 24 * 60 * MINUTE],
  [/^(اسبوع|اسابيع)/, 7 * 24 * 60 * MINUTE],
  [/^(شهر|اشهر|شهور)/, 30 * 24 * 60 * MINUTE],
  [/^(سن|عام|اعوام)/, 365 * 24 * 60 * MINUTE],
];
const DUAL = /^(يومين|ساعتين|دقيقتين|اسبوعين|شهرين|سنتين|عامين)$/;

function relativeDate(text, now = new Date()) {
  const normal = String(text || "")
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[أإآ]/g, "ا")
    .replace(/[ًٌٍَُِّْ]/g, "")
    .trim();
  if (!normal) return null;
  if (/الان|لحظ|للتو/.test(normal)) return new Date(now);
  if (/^امس/.test(normal)) return new Date(now.getTime() - 24 * 60 * MINUTE);
  const words = normal.replace(/^(قبل|منذ)\s+/, "").split(/\s+/);
  let amount = 1;
  let unitWord = words[0];
  if (/^\d+$/.test(words[0])) {
    amount = Number(words[0]);
    unitWord = words[1] || "";
  } else if (DUAL.test(words[0])) {
    amount = 2;
  }
  const unit = UNITS.find(([pattern]) => pattern.test(unitWord));
  if (!unit) return null;
  return new Date(now.getTime() - amount * unit[1]);
}

// ---------------------------------------------------------------------------
// Shared review pieces
// ---------------------------------------------------------------------------

// The like/dislike widget is the one part of a review that carries its id and kind.
function reviewRoots(tree, kind) {
  const widgets = findObjects(tree, (props) =>
    props.type === kind && Number.isInteger(props.id) && "likes" in props && "dislikes" in props);
  const byId = new Map(widgets.map((props) => [String(props.id), props]));
  const roots = findElements(tree, (element) => byId.has(String(element[2])) && /rounded-xl/.test(classOf(element)));
  return roots.map((element) => ({ element, widget: byId.get(String(element[2])) }));
}

function commentOf(element) {
  const box = findElements(element, (el) => /whitespace-pre-line/.test(classOf(el)))[0];
  const text = clean(textOf(box));
  return text && text !== NO_COMMENT ? text : null;
}

function dateTextOf(element) {
  const span = findElements(element, (el) => el[1] === "span" && typeof propsOf(el).children === "string"
    && /^(قبل|منذ|الآن|الان|أمس|امس)/.test(propsOf(el).children.trim()))[0];
  return span ? propsOf(span).children.trim() : null;
}

// ---------------------------------------------------------------------------
// Lecturer page
// ---------------------------------------------------------------------------
function parseDoctorPage(body, { now = new Date() } = {}) {
  const tree = pageTree(body);
  const info = findObjects(tree, (props) => props.doctor && typeof props.doctor === "object"
    && typeof props.doctor.id === "string" && "avg_final" in props.doctor)[0];
  if (!info) return null;
  const doctor = info.doctor;

  const badgeLabels = new Map();
  const reviews = reviewRoots(tree, "doctor").map(({ element, widget }) => {
    const tags = findElements(element, (el) => /^\d+$/.test(String(el[2])) && /rounded-full/.test(classOf(el)) && /border/.test(classOf(el)))
      .map((el) => ({ id: Number(el[2]), label: squash(textOf(el)) }))
      .filter((tag) => tag.label);
    for (const tag of tags) badgeLabels.set(tag.id, tag.label);

    const ratings = {};
    for (const span of findElements(element, (el) => Array.isArray(propsOf(el).children) && propsOf(el).children.length === 2)) {
      const [labelEl, valueEl] = propsOf(span).children;
      const key = CRITERIA[squash(textOf(labelEl))];
      const value = isElement(valueEl) ? propsOf(valueEl).children : null;
      if (key && Array.isArray(value) && typeof value[0] === "number") ratings[key] = value[0];
    }

    const courseBox = findElements(element, (el) => /bg-unimake-muted\/20/.test(classOf(el)))[0];
    const course = squash(textOf(courseBox));
    const dateText = dateTextOf(element);
    return {
      externalId: String(widget.id),
      course: course && course !== NO_COURSE ? course : null,
      tags: tags.map((tag) => tag.label),
      comment: commentOf(element),
      ratings, // 0-100 for each of explanation, dealing, grading, attendance
      likes: widget.likes,
      dislikes: widget.dislikes,
      dateText,
      postedAt: relativeDate(dateText, now),
    };
  });

  return {
    externalId: doctor.id,
    name: squash(doctor.name),
    department: doctor.college ? squash(doctor.college) : null,
    stats: {
      count: doctor.ratings_count ?? reviews.length,
      views: doctor.views_count ?? null,
      averages: { explanation: doctor.avg_1, dealing: doctor.avg_2, grading: doctor.avg_3, attendance: doctor.avg_4, final: doctor.avg_final },
      topTags: (doctor.top_badges || []).map((id) => badgeLabels.get(id)).filter(Boolean),
    },
    reviews,
  };
}

// ---------------------------------------------------------------------------
// Course page
// ---------------------------------------------------------------------------
function parseSubjectPage(body, { now = new Date() } = {}) {
  const tree = pageTree(body);
  const heading = findElements(tree, (el) => el[1] === "h1")[0];
  const code = squash(textOf(heading));

  const distribution = {};
  for (const row of findElements(tree, (el) => classOf(el) === "contents")) {
    const children = propsOf(row).children;
    if (!Array.isArray(children)) continue;
    const label = squash(textOf(children[0]));
    const bar = children.find((child) => isElement(child) && typeof propsOf(child).value === "number");
    if (DIFFICULTIES.includes(label) && bar) distribution[label] = Math.round(propsOf(bar).value * 10) / 10;
  }

  const overall = findElements(tree, (el) => /shadow-rate-/.test(classOf(el)) && DIFFICULTIES.includes(squash(textOf(el))))[0];
  const gradeLine = findElements(tree, (el) => /^متوسط القريد/.test(squash(textOf(el))) && el[1] === "div")[0];
  const averageGrade = gradeLine ? squash(textOf(gradeLine)).replace(/^متوسط القريد:?\s*/, "") : null;

  const reviews = reviewRoots(tree, "subject").map(({ element, widget }) => {
    const labels = findElements(element, (el) => /rate-shadow/.test(classOf(el))).map((el) => squash(textOf(el)));
    const difficulty = labels.find((label) => DIFFICULTIES.includes(label)) || null;
    const grade = labels.find((label) => label !== difficulty) || null;
    const link = findElements(element, (el) => el[1] === "a" && /^\/ratings\/doctor\//.test(String(propsOf(el).href || "")))[0];
    const dateText = dateTextOf(element);
    return {
      externalId: String(widget.id),
      difficulty,
      grade: toArabicGrade(grade),
      instructor: link ? squash(textOf(link)) : null,
      comment: commentOf(element),
      likes: widget.likes,
      dislikes: widget.dislikes,
      dateText,
      postedAt: relativeDate(dateText, now),
    };
  });

  if (!code && !reviews.length && !Object.keys(distribution).length) return null;

  const nameEl = heading ? findElements(tree, (el) => el[1] === "span" && /text-unimake-muted/.test(classOf(el))
    && typeof propsOf(el).children === "string" && !/:/.test(propsOf(el).children))[0] : null;
  return {
    code,
    name: nameEl ? squash(textOf(nameEl)) : null,
    stats: {
      count: reviews.length,
      difficulty: overall ? squash(textOf(overall)) : null,
      averageGrade: toArabicGrade(averageGrade),
      distribution,
    },
    reviews,
  };
}

module.exports = { parseDoctorPage, parseSubjectPage, relativeDate, toArabicGrade, subjectKey, catalogueCode, DIFFICULTIES };
