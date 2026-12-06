const express = require("express");
const { authenticate, requireAdmin } = require("../middlewares/authMiddleware");
const SectionSnapshot = require("../models/SectionSnapshot");
const { courses } = require("../data/curriculum");
const { syncFromEdugate } = require("../services/edugateSync");
const { ratingsForInstructors } = require("../services/instructorRatings");

const router = express.Router();

const instructorsIn = (snapshot) => {
  const names = new Set();
  for (const course of snapshot.courses || []) {
    for (const group of course.groups) {
      if (group.instructor) names.add(group.instructor);
      for (const component of group.components) {
        for (const option of component.options) if (option.instructor) names.add(option.instructor);
      }
    }
  }
  return [...names];
};

// Public: the latest sections for one campus, with instructor ratings attached.
router.get("/sections", async (req, res) => {
  try {
    const gender = req.query.gender === "female" ? "female" : "male";
    const row = await SectionSnapshot.findOne({ where: { gender } });
    if (!row) return res.status(404).json({ error: "لم تتم مزامنة الشعب بعد. حاول لاحقاً." });

    let ratings = {};
    try {
      ratings = await ratingsForInstructors(instructorsIn(row.data));
    } catch (error) {
      console.error("Instructor ratings:", error);
    }
    res.set("Cache-Control", "public, max-age=300");
    res.json({ ...row.data, ratings });
  } catch (error) {
    console.error("Get sections error:", error);
    res.status(500).json({ error: "تعذر تحميل الشعب." });
  }
});

// Sync runs in the background; one at a time.
const job = { running: false, startedAt: null, finishedAt: null, log: [], error: null, result: null };

async function runSync() {
  if (job.running) return false;
  Object.assign(job, { running: true, startedAt: new Date(), finishedAt: null, log: [], error: null, result: null });
  const log = (line) => {
    job.log.push(line);
    console.log(`[sections] ${line}`);
  };
  try {
    const snapshots = await syncFromEdugate({ catalog: courses, log });
    for (const snapshot of snapshots) {
      await SectionSnapshot.upsert({
        gender: snapshot.gender,
        term: snapshot.term,
        syncedAt: snapshot.syncedAt,
        data: snapshot,
      });
    }
    job.result = snapshots.map((s) => ({ gender: s.gender, term: s.term, courses: s.courses.length, ...s.stats }));
    log("done");
  } catch (error) {
    job.error = error.message;
    log(`failed: ${error.message}`);
  } finally {
    job.running = false;
    job.finishedAt = new Date();
  }
  return true;
}

router.post("/sync", authenticate, requireAdmin, (req, res) => {
  if (job.running) return res.status(409).json({ error: "المزامنة تعمل حالياً.", job });
  runSync();
  res.status(202).json({ message: "بدأت مزامنة الشعب.", job });
});

router.get("/sync", authenticate, requireAdmin, async (req, res) => {
  const snapshots = await SectionSnapshot.findAll({ attributes: ["gender", "term", "syncedAt"] });
  res.json({ job, snapshots });
});

module.exports = { router, runSync };
