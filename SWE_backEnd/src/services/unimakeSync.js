// Weekly import of lecturer and course ratings from unimake.xyz into the Evaluation page.
//
// Courses: every course in the SWE catalogue, at /ratings/subject/<number> <prefix>.
// Doctors: everyone teaching SWE catalogue sections on Edugate (latest section snapshots),
// everyone already on the Evaluation page, and lecturers named in the course reviews.
// A name is looked up once with /ratings/doctor/!<name>; the doctor's unimake id is then
// kept on the Target, so later runs open the doctor's page directly and the name never changes.
//
// unimake shows the latest 100 comments per doctor, so the first run copies those and every
// weekly run adds the new ones. Its overall averages are copied too (they cover all ratings).
const { Target, Review } = require("../models/Evaluation");
const ExternalLink = require("../models/ExternalLink");
const SectionSnapshot = require("../models/SectionSnapshot");
const { courses: catalogue } = require("../data/curriculum");
const { courseKey, toWesternDigits } = require("./edugateParser");
const { instructorsIn } = require("./sectionSnapshot");
const { parseDoctorPage, parseSubjectPage, subjectKey, catalogueCode } = require("./unimakeParser");
const { classifyReview } = require("./reviewFilter");
const { normalizeName, namesMatch } = require("./nameMatch");

const SOURCE = "unimake";
const BASE = "https://www.unimake.xyz";
const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36";
const RECHECK_MISSING_DAYS = 30;
const UNKNOWN_NAMES = new Set(["لم يحدد", "غير محدد", ""]);

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** GET a unimake page as flight data; null when it doesn't exist. */
function createClient({ delayMs = 400, timeoutMs = 30000, fetchImpl = fetch } = {}) {
  let last = 0;
  return async function get(path) {
    for (let attempt = 1; ; attempt += 1) {
      const gap = last + delayMs - Date.now();
      if (gap > 0) await wait(gap);
      last = Date.now();
      try {
        const response = await fetchImpl(BASE + path, {
          headers: { RSC: "1", "User-Agent": USER_AGENT, "Accept-Language": "ar,en;q=0.8" },
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (response.status === 404) return null;
        if (!response.ok) throw new Error(`unimake answered ${response.status} for ${path}`);
        return await response.text();
      } catch (error) {
        if (attempt >= 3) throw error;
        await wait(1000 * 2 ** attempt);
      }
    }
  };
}

const sameName = (a, b) => {
  const x = normalizeName(a);
  const y = normalizeName(b);
  return Boolean(x) && (x === y || namesMatch(a, b) || namesMatch(b, a));
};

function reviewFields(review, kind, now) {
  const verdict = classifyReview(review);
  const base = {
    source: SOURCE,
    externalId: `${kind === "doctor" ? "d" : "s"}:${review.externalId}`,
    comment: review.comment,
    postedAt: review.postedAt || now,
    likes: review.likes || 0,
    dislikes: review.dislikes || 0,
    hidden: !verdict.ok,
    hiddenReason: verdict.ok ? null : `auto:${verdict.reasons.join(",")}`,
    hiddenAt: verdict.ok ? null : now,
  };
  if (kind === "doctor") {
    const r = review.ratings || {};
    const scale = (value) => (Number.isFinite(value) ? Math.round((value / 20) * 100) / 100 : null);
    return {
      ...base,
      explanation: scale(r.explanation),
      dealing: scale(r.dealing),
      grading: scale(r.grading),
      attendance: scale(r.attendance),
      tags: review.tags || [],
      subjectName: catalogueCode(review.course),
    };
  }
  return { ...base, tags: [], difficulty: review.difficulty, grade: review.grade, instructor: review.instructor };
}

/** Adds new reviews; existing ones only get fresh like counts (admin and filter decisions stay). */
async function saveReviews(target, reviews, kind, now, counts) {
  if (!reviews.length) return;
  const ids = reviews.map((review) => `${kind === "doctor" ? "d" : "s"}:${review.externalId}`);
  const existing = new Map(
    (await Review.findAll({ where: { source: SOURCE, externalId: ids }, attributes: ["id", "externalId", "likes", "dislikes"] }))
      .map((row) => [row.externalId, row]),
  );
  for (const review of reviews) {
    const fields = reviewFields(review, kind, now);
    const row = existing.get(fields.externalId);
    if (row) {
      if (row.likes !== fields.likes || row.dislikes !== fields.dislikes) {
        await row.update({ likes: fields.likes, dislikes: fields.dislikes });
      }
      continue;
    }
    await Review.create({ ...fields, targetId: target.id });
    counts.added += 1;
    if (fields.hidden) counts.filtered += 1;
  }
}

async function syncSubjects({ get, now, log, counts, instructors }) {
  const targets = await Target.findAll({ where: { type: "subject" } });
  for (const course of catalogue) {
    const key = subjectKey(course.code);
    const body = await get(`/ratings/subject/${encodeURIComponent(key)}`);
    const page = body ? parseSubjectPage(body, { now }) : null;
    if (!page || (!page.reviews.length && !page.stats.difficulty)) {
      counts.subjectsMissing += 1;
      continue;
    }

    let target = targets.find((t) => t.source === SOURCE && t.externalId === key)
      || targets.find((t) => !t.externalId && (courseKey(t.code || "") === courseKey(course.code)
        || toWesternDigits(t.name).includes(courseKey(course.code)) || normalizeName(t.name) === normalizeName(course.name)));
    const fields = {
      source: SOURCE,
      externalId: key,
      code: course.code,
      externalStats: page.stats,
      externalSyncedAt: now,
    };
    if (target) await target.update(fields);
    else {
      target = await Target.create({ ...fields, name: `${course.name} (${course.code})`, type: "subject", department: course.department || "هندسة البرمجيات" });
      targets.push(target);
    }
    await saveReviews(target, page.reviews, "subject", now, counts);
    for (const review of page.reviews) if (review.instructor) instructors.add(review.instructor);
    counts.subjects += 1;
    log(`course ${course.code}: ${page.reviews.length} reviews`);
  }
}

async function findDoctorId(name, get, now, counts) {
  const key = normalizeName(name);
  const cached = await ExternalLink.findOne({ where: { source: SOURCE, key } });
  const fresh = cached && now - new Date(cached.checkedAt) < RECHECK_MISSING_DAYS * 24 * 3600 * 1000;
  if (cached?.externalId) return { id: cached.externalId };
  if (fresh) return null;

  const body = await get(`/ratings/doctor/${encodeURIComponent(`!${name}`)}`);
  counts.lookups += 1;
  const page = body ? parseDoctorPage(body, { now }) : null;
  const match = page && sameName(name, page.name) ? page : null;
  const values = { source: SOURCE, key, externalId: match?.externalId || null, externalName: match?.name || page?.name || null, checkedAt: now };
  if (cached) await cached.update(values);
  else await ExternalLink.create(values);
  return match ? { id: match.externalId, page: match } : null;
}

async function syncDoctors({ get, now, log, counts, instructors }) {
  const targets = await Target.findAll({ where: { type: "doctor" } });
  const snapshots = await SectionSnapshot.findAll();
  const names = new Set(instructors);
  for (const snapshot of snapshots) for (const name of instructorsIn(snapshot.data)) names.add(name);
  for (const target of targets) if (!target.externalId) names.add(target.name);

  // Doctors already linked come first, by id; then every other name is looked up once.
  const ids = new Map(targets.filter((t) => t.source === SOURCE && t.externalId).map((t) => [t.externalId, null]));
  for (const name of names) {
    if (UNKNOWN_NAMES.has(name.trim()) || normalizeName(name).split(" ").length < 2) continue;
    if (targets.some((t) => t.externalId && sameName(name, t.name))) continue;
    const found = await findDoctorId(name, get, now, counts);
    if (found && !ids.has(found.id)) ids.set(found.id, found.page || null);
  }

  for (const [id, prefetched] of ids) {
    const page = prefetched || (await get(`/ratings/doctor/${encodeURIComponent(id)}`).then((body) => body && parseDoctorPage(body, { now })));
    if (!page) {
      counts.doctorsMissing += 1;
      continue;
    }
    let target = targets.find((t) => t.source === SOURCE && t.externalId === page.externalId)
      || targets.find((t) => !t.externalId && sameName(t.name, page.name));
    const fields = { source: SOURCE, externalId: page.externalId, externalStats: page.stats, externalSyncedAt: now };
    if (target) await target.update(fields); // the name stays as it is on this site
    else {
      target = await Target.create({ ...fields, name: page.name, type: "doctor", department: page.department || "هندسة البرمجيات" });
      targets.push(target);
    }
    await saveReviews(target, page.reviews, "doctor", now, counts);
    counts.doctors += 1;
    log(`doctor ${target.name}: ${page.reviews.length} reviews`);
  }
}

/** Runs the whole import. Returns counts for the admin page and the script. */
async function syncRatings({ log = () => {}, now = new Date(), client, only } = {}) {
  const get = client || createClient();
  const counts = { subjects: 0, subjectsMissing: 0, doctors: 0, doctorsMissing: 0, lookups: 0, added: 0, filtered: 0 };
  const instructors = new Set();
  if (only !== "doctors") await syncSubjects({ get, now, log, counts, instructors });
  if (only !== "subjects") await syncDoctors({ get, now, log, counts, instructors });
  log(`done: ${JSON.stringify(counts)}`);
  return counts;
}

module.exports = { syncRatings, createClient, subjectKey, catalogueCode, reviewFields, SOURCE };
