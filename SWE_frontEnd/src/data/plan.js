// Default SWE study plan (levels 3–8). Levels 1–2 are the common first year (32 hours).
// Keep in sync with SWE_backEnd/src/data/curriculum.js.

export const LEVELS = [
  { key: "third", label: "المستوى الثالث", description: "بداية مقررات التخصص الأساسية" },
  { key: "fourth", label: "المستوى الرابع", description: "مقررات التخصص والعلوم المساندة" },
  { key: "fifth", label: "المستوى الخامس", description: "مقررات هندسة البرمجيات الأساسية" },
  { key: "sixth", label: "المستوى السادس", description: "مقررات متقدمة في هندسة البرمجيات" },
  { key: "seventh", label: "المستوى السابع", description: "مقررات متقدمة ومشروع التخرج" },
  { key: "eighth", label: "المستوى الثامن", description: "مقررات التخرج والمقررات النهائية" },
];

export const LEVEL_KEYS = LEVELS.map((level) => level.key);

export const LEVEL_NAMES = Object.fromEntries(LEVELS.map((level) => [level.key, level.label]));

export const DEFAULT_PLAN = {
  third: ["فيز ١٠٣", "ريض ١٠٦", "عال ١١١", "ريض ١٥١"],
  fourth: ["فيز ١٠٤", "عال ١١٣", "هاب ٢١١", "ريض ٢٤٤", "هال ٣٠٣"],
  fifth: ["عال ٢١٢", "عال ٢٢٠", "هاب ٣١٢", "هاب ٣١٤"],
  sixth: ["عال ٢٢٧", "نال ٢٣٠", "هاب ٣٢١", "هاب ٣٣٣", "هاب ٣٨١"],
  seventh: ["سلم ١٠٧", "هاب ٤٣٤", "هاب ٤٤٤", "هاب ٤٧٧", "هاب ٤٨٢", "هاب ٤٩٦"],
  eighth: ["سلم ١٠٨", "هاب ٤٥٥", "هاب ٤٦٦", "هاب ٤٩٧", "هاب ٤٧٩"],
};
