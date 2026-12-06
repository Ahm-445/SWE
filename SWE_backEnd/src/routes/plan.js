const express = require("express");
const { authenticate } = require("../middlewares/authMiddleware");
const UserPlan = require("../models/UserPlan");
const { courses, LEVEL_KEYS, DEFAULT_PLAN } = require("../data/curriculum");
const { createPlanRules } = require("../utils/planRules");

const router = express.Router();
const rules = createPlanRules({ courses, levelKeys: LEVEL_KEYS, defaultPlan: DEFAULT_PLAN });

const getPlan = async (userId) => {
  const row = await UserPlan.findOne({ where: { user_id: userId } });
  return {
    levels: row ? rules.normalizePlan(row.levels) : rules.normalizePlan(DEFAULT_PLAN),
    isCustom: Boolean(row),
  };
};

router.get("/", authenticate, async (req, res) => {
  try {
    res.json(await getPlan(req.user.id));
  } catch (error) {
    console.error("Get plan error:", error);
    res.status(500).json({ error: "تعذر تحميل الخطة الدراسية." });
  }
});

router.put("/", authenticate, async (req, res) => {
  try {
    const proposed = req.body?.levels;
    const current = await getPlan(req.user.id);

    // Reject anything the current plan does not already break (same check the UI runs).
    const errors = rules.newErrors(current.levels, proposed);
    if (errors.length) {
      return res.status(400).json({ error: errors[0].message, errors });
    }

    const levels = rules.normalizePlan(proposed);
    await UserPlan.upsert({ user_id: req.user.id, levels });
    res.json({ levels, isCustom: true });
  } catch (error) {
    console.error("Save plan error:", error);
    res.status(500).json({ error: "تعذر حفظ الخطة الدراسية." });
  }
});

router.delete("/", authenticate, async (req, res) => {
  try {
    await UserPlan.destroy({ where: { user_id: req.user.id } });
    res.json({ levels: rules.normalizePlan(DEFAULT_PLAN), isCustom: false });
  } catch (error) {
    console.error("Reset plan error:", error);
    res.status(500).json({ error: "تعذر إعادة ضبط الخطة الدراسية." });
  }
});

module.exports = router;
