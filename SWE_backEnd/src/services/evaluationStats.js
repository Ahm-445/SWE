// Overall numbers for a doctor or course on the Evaluation page.
// Reviews written on this site are averaged as before (1-5 per criterion, shown as %).
// For targets imported from unimake, its overall averages (which cover every rating there,
// not only the latest comments we copy) are combined with the site's own reviews by count.
// No database imports, so it can be unit-tested on its own.

const CRITERIA = ["explanation", "dealing", "grading", "attendance"];

const round1 = (value) => Math.round(value * 10) / 10;
const hasCriteria = (review) => CRITERIA.every((key) => review[key] !== null && review[key] !== undefined);

function summarizeTarget(target, reviews = []) {
  const visible = reviews.filter((review) => !review.hidden);
  const own = visible.filter((review) => !review.source && hasCriteria(review));
  const external = target?.externalStats || null;
  const externalAverages = external?.averages && Number.isFinite(external.averages.explanation) ? external.averages : null;
  const externalCount = externalAverages ? Number(external.count) || 0 : 0;

  let averages = null;
  const weight = own.length + externalCount;
  if (weight > 0) {
    averages = {};
    for (const key of CRITERIA) {
      const ownSum = own.reduce((sum, review) => sum + Number(review[key]) * 20, 0);
      const externalSum = externalAverages ? externalAverages[key] * externalCount : 0;
      averages[key] = round1((ownSum + externalSum) / weight);
    }
    averages.final = round1(CRITERIA.reduce((sum, key) => sum + averages[key], 0) / CRITERIA.length);
  }

  // Tags: unimake's most frequent first, then the most frequent on this site.
  const counts = new Map();
  for (const review of own.concat(visible.filter((review) => review.source))) {
    for (const tag of review.tags || []) counts.set(tag, (counts.get(tag) || 0) + 1);
  }
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([tag]) => tag);
  const topTags = [...new Set([...(external?.topTags || []), ...ranked])].slice(0, 5);

  const totalRatings = Math.max(
    (external ? Number(external.count) || 0 : 0) + visible.filter((review) => !review.source).length,
    visible.length,
  );

  const stats = {
    totalRatings,
    averages: averages || { explanation: null, dealing: null, grading: null, attendance: null, final: null },
    topTags,
    source: external ? target.source || "unimake" : null,
  };
  if (external && (external.difficulty || external.distribution)) {
    stats.difficulty = external.difficulty || null;
    stats.averageGrade = external.averageGrade || null;
    stats.distribution = external.distribution || {};
  }
  return stats;
}

module.exports = { summarizeTarget, CRITERIA };
