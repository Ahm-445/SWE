// A small rule-based classifier for review comments.
// It flags comments that should not be published: vulgar words, insults aimed at people,
// threats, and adverts or contact details. Criticism of a course or a lecturer's teaching is fine.
// Imported reviews that fail are stored hidden (so the weekly sync doesn't bring them back)
// and new reviews that fail are refused. The admin page can restore a false positive.

// Every list is written in normalized form (see normalize below): no hamza forms, ه for ة, ي for ى.
const VULGAR = [
  "كس", "كسمك", "كسختك", "زب", "زبي", "طيز", "طيزك", "نيك", "نيكه", "منيوك", "منيك", "انيكك", "متناك",
  "شرموط", "شرموطه", "شراميط", "عاهر", "عاهره", "قحبه", "قحاب", "لوطي", "خول", "ديوث", "خرا", "خره",
  "fuck", "fucking", "shit", "bitch", "asshole", "dick", "pussy", "bastard",
];

const INSULTS = [
  "حمار", "حماره", "حمير", "غبي", "غبيه", "اغبياء", "كلب", "كلبه", "كلاب",
  "حقير", "حقيره", "تافه", "تافهه", "وسخ", "وسخه", "واطي", "سافل", "سافله", "نذل", "حثاله", "خنزير",
  "قذر", "قذره", "معاق", "متخلف", "متخلفه", "جزمه", "ملعون", "يلعن", "يلعنه", "يلعنك", "لعنه", "حرامي",
  "idiot", "stupid", "moron", "retard",
];

const THREATS = ["بقتله", "اقتله", "بذبحه", "اذبحه", "بضربه", "اضربه", "بقتلك", "اذبحك"];

const ADVERTS = ["واتس", "واتساب", "سناب", "تلقرام", "تليجرام", "تيليجرام", "telegram", "whatsapp", "snapchat"];
const INSULT_PHRASES = ["يا حيوان", "يا حيوانه", "يا بهيمه", "يا زباله"];
const ADVERT_PHRASES = ["حل واجبات", "حلول واجبات", "خدمات طلابيه", "للتواصل خاص", "تواصل خاص", "نحل الواجبات"];

const PREFIXES = ["وال", "بال", "فال", "كال", "لل", "ال", "يا", "و", "ف", "ب", "ل"];
const SUFFIXES = ["هم", "ها", "كم", "ين", "ون", "ات", "ه", "ك", "ي"];

function normalize(text = "") {
  return String(text)
    .toLowerCase()
    .replace(/[ًٌٍَُِّْـ]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/(\p{L})\1{2,}/gu, "$1"); // "حماااار" -> "حمار"
}

// A word plus the forms it takes without common prefixes and suffixes: "والحمار" -> "حمار".
function forms(word) {
  const out = new Set([word]);
  for (const prefix of PREFIXES) {
    if (word.startsWith(prefix) && word.length - prefix.length >= 2) out.add(word.slice(prefix.length));
  }
  for (const base of [...out]) {
    for (const suffix of SUFFIXES) {
      if (base.endsWith(suffix) && base.length - suffix.length >= 2) out.add(base.slice(0, -suffix.length));
    }
  }
  return out;
}

const VULGAR_SET = new Set(VULGAR);
const INSULT_SET = new Set(INSULTS);
const THREAT_SET = new Set(THREATS);
const ADVERT_SET = new Set(ADVERTS);

const URL_PATTERN = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|me|io|sa|xyz|ly)\b|t\.me\/|wa\.me\/)/i;
const HANDLE_PATTERN = /(^|\s)@[a-z0-9_.]{3,}/i;

const REASON_LABELS = {
  vulgar: "ألفاظ خادشة",
  insult: "إساءة أو شتم",
  threat: "تهديد",
  advert: "إعلان أو بيانات تواصل",
};

/**
 * classifyReview({ comment }) -> { ok, reasons: ["vulgar" | "insult" | "threat" | "advert"], words }
 */
function classifyReview({ comment } = {}) {
  const text = normalize(comment || "");
  const reasons = new Set();
  const words = new Set();
  if (!text.trim()) return { ok: true, reasons: [], words: [] };

  for (const token of text.split(/[^\p{L}\p{N}]+/u).filter(Boolean)) {
    for (const form of forms(token)) {
      if (VULGAR_SET.has(form)) { reasons.add("vulgar"); words.add(token); }
      else if (INSULT_SET.has(form)) { reasons.add("insult"); words.add(token); }
      else if (THREAT_SET.has(form)) { reasons.add("threat"); words.add(token); }
      else if (ADVERT_SET.has(form)) { reasons.add("advert"); words.add(token); }
    }
  }

  const compact = text.replace(/[\s-]/g, "");
  if (URL_PATTERN.test(text) || HANDLE_PATTERN.test(text) || /(\+?966|05)\d{8}/.test(compact) || /\d{9,}/.test(compact)) {
    reasons.add("advert");
  }
  for (const phrase of ADVERT_PHRASES) if (text.includes(phrase)) reasons.add("advert");
  for (const phrase of INSULT_PHRASES) if (text.includes(phrase)) reasons.add("insult");

  return { ok: reasons.size === 0, reasons: [...reasons], words: [...words] };
}

const describeReasons = (reasons = []) => reasons.map((reason) => REASON_LABELS[reason] || reason).join("، ");

module.exports = { classifyReview, describeReasons, normalize, REASON_LABELS };
