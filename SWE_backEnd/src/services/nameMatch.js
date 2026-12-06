// Name matching between Edugate instructors and doctors rated on the Evaluation page.
// No database imports, so it can be unit-tested on its own.

// Titles people type before a doctor's name on the Evaluation page (after normalizing).
const TITLES = new Set(["د", "دكتور", "دكتوره", "الدكتور", "الدكتوره", "ا", "استاذ", "الاستاذ", "استاذه", "الاستاذه", "م", "بروف", "بروفيسور"]);

// Arabic spelling variants are common between the two sources (أحمد/احمد, على/علي, ة/ه).
// Word boundaries (\b) don't work for Arabic in JS regexes, so titles are dropped word by word.
function normalizeName(name = "") {
  return String(name)
    .replace(/[ًٌٍَُِّْـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\s]/gu, " ")
    .split(/\s+/)
    .filter((word) => word && !TITLES.has(word))
    .join(" ");
}

// A rated name matches when its first and last words both appear, in order, in the Edugate name.
function namesMatch(edugateName, ratedName) {
  const full = normalizeName(edugateName).split(" ");
  const rated = normalizeName(ratedName).split(" ").filter(Boolean);
  if (rated.length < 2 || full.length < 2) return false;
  const first = full.indexOf(rated[0]);
  if (first !== 0) return false;
  return full.slice(1).includes(rated[rated.length - 1]);
}

module.exports = { normalizeName, namesMatch };
