const express = require("express");
const { Op } = require("sequelize");
const { body, query, param } = require('express-validator');
const { sequelize } = require("../config/db");
const { Target, Review } = require("../models/Evaluation.js");
const validateInputs = require('../middlewares/validateInputs');
const { authenticate, requireAdmin } = require("../middlewares/authMiddleware");
const { summarizeTarget } = require("../services/evaluationStats");
const { classifyReview, describeReasons } = require("../services/reviewFilter");
const { toArabicDigits, toWesternDigits } = require("../services/edugateParser");
const { job: ratingsJob, runRatingsSync, lastRuns } = require("../services/ratingsJob");
const router = express.Router();

// Newest first; imported reviews are dated by when they were written, not when they were copied.
const POSTED = sequelize.literal('COALESCE("Review"."postedAt", "Review"."createdAt")');
const PUBLIC_REVIEW_FIELDS = [
  "id", "explanation", "dealing", "grading", "attendance", "tags", "comment", "subjectName", "grade",
  "difficulty", "instructor", "source", "postedAt", "likes", "dislikes", "createdAt",
];

// Course codes are written with Arabic-Indic digits ("عال ٢١٢"), people often type "عال 212".
const nameVariants = (text) => [...new Set([text, toArabicDigits(text), toWesternDigits(text)])];

router.get("/search", [
  query('q').optional().isString().trim().escape(),
  query('type').optional().isIn(['doctor', 'subject'])
], validateInputs, async (req, res) => {
  try {
    const { q, type } = req.query;
    if (!q) return res.json([]);

    const patterns = nameVariants(q.trim()).map((text) => `%${text}%`);
    const whereClause = {
      [Op.or]: [
        { name: { [Op.iLike]: { [Op.any]: patterns } } },
        { code: { [Op.iLike]: { [Op.any]: patterns } } },
      ],
    };
    if (type) whereClause.type = type;

    const targets = await Target.findAll({
      where: whereClause,
      attributes: ["id", "name", "type", "department", "code"],
      limit: 6,
    });
    res.json(targets);
  } catch (error) {
    res.status(500).json({ error: "خطأ في البحث" });
  }
});

router.get("/target/:id", [
  param('id').isInt().withMessage('المعرف يجب أن يكون رقماً')
], validateInputs, async (req, res) => {
  try {
    const target = await Target.findByPk(req.params.id);
    if (!target) return res.status(404).json({ error: "غير موجود" });

    await target.increment("viewsCount");
    target.viewsCount += 1;

    const reviews = await Review.findAll({
      where: { targetId: target.id, hidden: false },
      attributes: PUBLIC_REVIEW_FIELDS,
      order: [[POSTED, 'DESC']],
    });

    res.json({
      target: {
        id: target.id,
        name: target.name,
        type: target.type,
        department: target.department,
        code: target.code,
        viewsCount: target.viewsCount,
        source: target.source,
        externalSyncedAt: target.externalSyncedAt,
      },
      stats: summarizeTarget(target, reviews),
      reviews,
    });
  } catch (error) {
    res.status(500).json({ error: "خطأ في جلب التقييمات" });
  }
});

router.post("/review", [
  body('targetId').optional().isInt(),
  body('targetName').optional().isString().trim().escape(),
  body('type').optional().isIn(['doctor', 'subject']),
  body('ratings.explanation').isFloat({ min: 1, max: 5 }),
  body('ratings.dealing').isFloat({ min: 1, max: 5 }),
  body('ratings.grading').isFloat({ min: 1, max: 5 }),
  body('ratings.attendance').isFloat({ min: 1, max: 5 }),
  body('tags.*').isString().trim().escape(),
  body('comment').optional().isString().trim().isLength({ max: 500 }).escape(),
  body('subjectName').optional().isString().trim().escape(),
  body('grade').optional().isString().trim().escape()
], validateInputs, async (req, res) => {
  try {
    const { targetId, targetName, type, ratings, tags, comment, subjectName, grade } = req.body;

    const verdict = classifyReview({ comment });
    if (!verdict.ok) {
      return res.status(400).json({
        error: `لم يتم نشر التقييم لأن التعليق يحتوي على ${describeReasons(verdict.reasons)}. عدّل التعليق وحاول مرة أخرى.`,
        reasons: verdict.reasons,
      });
    }

    let target;

    if (targetId) {
      target = await Target.findByPk(targetId);
    } else if (targetName) {
      const [foundTarget] = await Target.findOrCreate({
        where: { name: targetName.trim(), type: type || "doctor" },
        defaults: { name: targetName.trim(), type: type || "doctor" }
      });
      target = foundTarget;
    }

    if (!target) return res.status(400).json({ error: "يجب تحديد الدكتور أو المادة" });

    await Review.create({
      targetId: target.id,
      explanation: ratings.explanation,
      dealing: ratings.dealing,
      grading: ratings.grading,
      attendance: ratings.attendance,
      tags: tags?.slice(0, 5) || [],
      comment,
      subjectName,
      grade,
      postedAt: new Date(),
    });

    res.status(201).json({ success: true, targetId: target.id });
  } catch (error) {
    res.status(500).json({ error: "تعذر حفظ التقييم" });
  }
});

// ---------------------------------------------------------------------------
// Admin: find reviews by doctor/course name or text and by date, hide or restore them,
// and start the unimake import.
// ---------------------------------------------------------------------------
const admin = [authenticate, requireAdmin];

router.get("/admin/reviews", admin, [
  query('q').optional().isString().trim().isLength({ max: 100 }),
  query('from').optional().isISO8601(),
  query('to').optional().isISO8601(),
  query('status').optional().isIn(['all', 'visible', 'hidden', 'auto', 'admin']),
  query('type').optional().isIn(['doctor', 'subject']),
  query('source').optional().isIn(['unimake', 'site']),
  query('page').optional().isInt({ min: 1 }),
], validateInputs, async (req, res) => {
  try {
    const { q, from, to, status = "all", type, source } = req.query;
    const page = Number(req.query.page) || 1;
    const limit = 25;

    const and = [];
    if (q) {
      const patterns = nameVariants(q).map((text) => `%${text}%`);
      and.push({
        [Op.or]: [
          { "$Target.name$": { [Op.iLike]: { [Op.any]: patterns } } },
          { "$Target.code$": { [Op.iLike]: { [Op.any]: patterns } } },
          { comment: { [Op.iLike]: { [Op.any]: patterns } } },
          { instructor: { [Op.iLike]: { [Op.any]: patterns } } },
        ],
      });
    }
    if (from) and.push(sequelize.where(POSTED, Op.gte, new Date(from)));
    if (to) {
      const end = new Date(to);
      if (/^\d{4}-\d{2}-\d{2}$/.test(to)) end.setUTCDate(end.getUTCDate() + 1); // whole last day
      and.push(sequelize.where(POSTED, Op.lt, end));
    }
    if (status === "visible") and.push({ hidden: false });
    if (status === "hidden") and.push({ hidden: true });
    if (status === "auto") and.push({ hiddenReason: { [Op.like]: "auto:%" } });
    if (status === "admin") and.push({ hiddenReason: "admin" });
    if (type) and.push({ "$Target.type$": type });
    if (source === "unimake") and.push({ source: "unimake" });
    if (source === "site") and.push({ source: null });

    const { rows, count } = await Review.findAndCountAll({
      where: and.length ? { [Op.and]: and } : {},
      include: [{ model: Target, attributes: ["id", "name", "type", "code"] }],
      order: [[POSTED, "DESC"], ["id", "DESC"]],
      limit,
      offset: (page - 1) * limit,
    });

    res.json({ total: count, page, pages: Math.max(1, Math.ceil(count / limit)), reviews: rows });
  } catch (error) {
    console.error("Admin reviews:", error);
    res.status(500).json({ error: "تعذر جلب التقييمات" });
  }
});

// Hidden rather than removed, so an imported review isn't copied back by the next weekly sync.
router.delete("/admin/reviews/:id", admin, [param('id').isInt()], validateInputs, async (req, res) => {
  const review = await Review.findByPk(req.params.id);
  if (!review) return res.status(404).json({ error: "التقييم غير موجود" });
  await review.update({ hidden: true, hiddenReason: "admin", hiddenAt: new Date() });
  res.json({ success: true, review });
});

router.post("/admin/reviews/:id/restore", admin, [param('id').isInt()], validateInputs, async (req, res) => {
  const review = await Review.findByPk(req.params.id);
  if (!review) return res.status(404).json({ error: "التقييم غير موجود" });
  await review.update({ hidden: false, hiddenReason: null, hiddenAt: null });
  res.json({ success: true, review });
});

router.post("/admin/ratings-sync", admin, (req, res) => {
  if (ratingsJob.running) return res.status(409).json({ error: "الاستيراد يعمل حالياً.", job: ratingsJob });
  runRatingsSync();
  res.status(202).json({ message: "بدأ استيراد التقييمات.", job: ratingsJob });
});

router.get("/admin/ratings-sync", admin, async (req, res) => {
  const runs = await lastRuns().catch(() => []);
  res.json({ job: ratingsJob, runs });
});

module.exports = router;
