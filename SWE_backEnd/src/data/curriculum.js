// Course catalogue and default study plan used to validate saved plans.
// Generated from SWE_frontEnd/src/data/courses.js and plan.js. Keep in sync.

const courses = [
  {
    "code": "فيز ١٠٣",
    "name": "فيزياء عامة (١)",
    "department": "الفيزياء",
    "prerequisite": "",
    "hours": 4
  },
  {
    "code": "ريض ١٠٦",
    "name": "حساب التكامل",
    "department": "الرياضيات",
    "prerequisite": "",
    "hours": 3
  },
  {
    "code": "عال ١١١",
    "name": "برمجة حاسبات (١)",
    "department": "علوم الحاسب",
    "prerequisite": "",
    "hours": 4
  },
  {
    "code": "ريض ١٥١",
    "name": "الرياضيات المحددة",
    "department": "الرياضيات",
    "prerequisite": "",
    "hours": 3
  },
  {
    "code": "فيز ١٠٤",
    "name": "فيزياء عامة (٢)",
    "department": "الفيزياء",
    "prerequisite": "فيز ١٠٣",
    "hours": 4
  },
  {
    "code": "عال ١١٣",
    "name": "برمجة حاسبات (٢)",
    "department": "علوم الحاسب",
    "prerequisite": "عال ١١١",
    "hours": 4
  },
  {
    "code": "هاب ٢١١",
    "name": "مدخل إلى هندسة البرمجيات",
    "department": "هندسة البرمجيات",
    "prerequisite": "عال ١١١, ريض ١٥١",
    "hours": 3
  },
  {
    "code": "ريض ٢٤٤",
    "name": "الجبر الخطي",
    "department": "الرياضيات",
    "prerequisite": "ريض ١٠٦",
    "hours": 3
  },
  {
    "code": "هال ٣٠٣",
    "name": "اتصالات وشبكات الحاسب",
    "department": "هندسة الحاسب",
    "prerequisite": "عال ١١١",
    "hours": 3
  },
  {
    "code": "عال ٢١٢",
    "name": "تراكيب البيانات",
    "department": "علوم الحاسب",
    "prerequisite": "عال ١١٣",
    "hours": 3
  },
  {
    "code": "عال ٢٢٠",
    "name": "تنظيم الحاسبات",
    "department": "علوم الحاسب",
    "prerequisite": "عال ١١١",
    "hours": 3
  },
  {
    "code": "هاب ٣١٢",
    "name": "هندسة متطلبات البرمجيات",
    "department": "هندسة البرمجيات",
    "prerequisite": "عال ١١٣, هاب ٢١١",
    "hours": 3
  },
  {
    "code": "هاب ٣١٤",
    "name": "هندسة أمن البرمجيات",
    "department": "هندسة البرمجيات",
    "prerequisite": "هال ٣٠٣",
    "hours": 3
  },
  {
    "code": "عال ٢٢٧",
    "name": "نظم التشغيل",
    "department": "علوم الحاسب",
    "prerequisite": "عال ٢٢٠, عال ٢١٢",
    "hours": 3
  },
  {
    "code": "نال ٢٣٠",
    "name": "أسس قواعد البيانات",
    "department": "نظم المعلومات",
    "prerequisite": "عال ٢١٢",
    "hours": 3
  },
  {
    "code": "هاب ٣٢١",
    "name": "تصميم وعمارة البرمجيات",
    "department": "هندسة البرمجيات",
    "prerequisite": "هاب ٣١٢, هاب ٣١٤",
    "hours": 3
  },
  {
    "code": "هاب ٣٣٣",
    "name": "ضمان جودة البرمجيات",
    "department": "هندسة البرمجيات",
    "prerequisite": "هاب ٣١٢",
    "hours": 3
  },
  {
    "code": "هاب ٣٨١",
    "name": "تطوير تطبيقات الشبكة العنكبوتية",
    "department": "هندسة البرمجيات",
    "prerequisite": "هاب ٢١١",
    "hours": 3
  },
  {
    "code": "سلم ١٠٧",
    "name": "أخلاقيات المهنة",
    "department": "التربية",
    "prerequisite": "",
    "hours": 2
  },
  {
    "code": "هاب ٤٣٤",
    "name": "الاختبار والتحقق من البرمجيات",
    "department": "هندسة البرمجيات",
    "prerequisite": "هاب ٣٣٣",
    "hours": 3
  },
  {
    "code": "هاب ٤٨٢",
    "name": "التفاعلية بين الإنسان والحاسب",
    "department": "هندسة البرمجيات",
    "prerequisite": "هاب ٣٨١",
    "hours": 3
  },
  {
    "code": "هاب ٤٤٤",
    "name": "معمل بناء البرمجيات",
    "department": "هندسة البرمجيات",
    "prerequisite": "هاب ٣٣٣, هاب ٣٢١",
    "hours": 2
  },
  {
    "code": "هاب ٤٧٧",
    "name": "الأخلاقيات والممارسة المهنية في هندسة البرمجيات",
    "department": "هندسة البرمجيات",
    "prerequisite": "Complete 95 hours",
    "hours": 2
  },
  {
    "code": "هاب ٤٧٩",
    "name": "التدريب الميداني",
    "department": "هندسة البرمجيات",
    "prerequisite": "Complete 95 hours",
    "hours": 1
  },
  {
    "code": "هاب ٤٩٦",
    "name": "مشروع تخرج (١)",
    "department": "هندسة البرمجيات",
    "prerequisite": "هاب ٣٢١, Complete 95 hours",
    "hours": 3
  },
  {
    "code": "سلم ١٠٨",
    "name": "قضايا معاصرة",
    "department": "التربية",
    "prerequisite": "",
    "hours": 2
  },
  {
    "code": "هاب ٤٥٥",
    "name": "صيانة وتطوير البرمجيات",
    "department": "هندسة البرمجيات",
    "prerequisite": "هاب ٤٣٤",
    "hours": 2
  },
  {
    "code": "هاب ٤٦٦",
    "name": "إدارة مشاريع البرمجيات",
    "department": "هندسة البرمجيات",
    "prerequisite": "هاب ٣٣٣",
    "hours": 3
  },
  {
    "code": "هاب ٤٩٧",
    "name": "مشروع تخرج (٢)",
    "department": "هندسة البرمجيات",
    "prerequisite": "هاب ٤٩٦",
    "hours": 3
  },
  {
    "code": "سلم ١٠٠",
    "name": "دراسات في السيرة النبوية",
    "department": "التربية",
    "prerequisite": "",
    "hours": 2
  },
  {
    "code": "قرأ ١٠٠",
    "name": "القرآن الكريم",
    "department": "التربية",
    "prerequisite": "",
    "hours": 2
  },
  {
    "code": "سلم ١٠٢",
    "name": "الأسرة في الإسلام",
    "department": "التربية",
    "prerequisite": "",
    "hours": 2
  },
  {
    "code": "سلم ١٠٣",
    "name": "النظام الإقتصادي الإسلامي",
    "department": "التربية",
    "prerequisite": "",
    "hours": 2
  },
  {
    "code": "سلم ١٠٥",
    "name": "حقوق الإنسان",
    "department": "التربية",
    "prerequisite": "",
    "hours": 2
  },
  {
    "code": "سلم ١٠٦",
    "name": "الفقه الطبي",
    "department": "التربية",
    "prerequisite": "",
    "hours": 2
  },
  {
    "code": "بحث ١٢٢",
    "name": "مقدمة في بحوث العمليات",
    "department": "البحوث والعمليات",
    "prerequisite": "",
    "hours": 3
  },
  {
    "code": "ريض ٢٠٣",
    "name": "حساب التفاضل والتكامل",
    "department": "الرياضيات",
    "prerequisite": "ريض ١٠٦",
    "hours": 3
  },
  {
    "code": "ريض ٢٥٤",
    "name": "الطرائق العددية",
    "department": "الرياضيات",
    "prerequisite": "ريض ٢٤٤",
    "hours": 3
  },
  {
    "code": "كيح ١٠١",
    "name": "كيمياء حيوية عامة",
    "department": "الكيمياء",
    "prerequisite": "",
    "hours": 4
  },
  {
    "code": "حدق ١٤٠",
    "name": "علم الأحياء الدقيقة",
    "department": "الأحياء",
    "prerequisite": "",
    "hours": 3
  },
  {
    "code": "حين ١٤٥",
    "name": "علم الأحياء",
    "department": "الأحياء",
    "prerequisite": "",
    "hours": 3
  },
  {
    "code": "جاف ٢٠١",
    "name": "أسس الجيوفيزياء",
    "department": "الفيزياء",
    "prerequisite": "",
    "hours": 3
  },
  {
    "code": "فيز ٢٠١",
    "name": "فيزياء رياضية (١)",
    "department": "الفيزياء",
    "prerequisite": "",
    "hours": 3
  },
  {
    "code": "عال ٢١٥",
    "name": "البرمجة الإجرائية بلغة \"C\"",
    "department": "علوم الحاسب",
    "prerequisite": "عال ١١١",
    "hours": 3
  },
  {
    "code": "عال ٣١١",
    "name": "تصميم وتحليل الخوارزميات",
    "department": "علوم الحاسب",
    "prerequisite": "عال ٢١٢",
    "hours": 3
  },
  {
    "code": "هال ٣١٦",
    "name": "عمارة الحاسبات ولغات التجميع",
    "department": "هندسة الحاسب",
    "prerequisite": "عال ٢٢٠",
    "hours": 3
  },
  {
    "code": "هال ٣١٨",
    "name": "النظم المضمنة",
    "department": "هندسة الحاسب",
    "prerequisite": "هاب ٣٣٣",
    "hours": 4
  },
  {
    "code": "عال ٣٦١",
    "name": "الذكاء الاصطناعي",
    "department": "علوم الحاسب",
    "prerequisite": "عال ٢١٢",
    "hours": 3
  },
  {
    "code": "نال ٣٨٥",
    "name": "نظم تخطيط موارد المؤسسات",
    "department": "نظم المعلومات",
    "prerequisite": "نال ٢٣٠",
    "hours": 3
  },
  {
    "code": "هال ٤٤٥",
    "name": "بروتوكولات وخوارزميات الشبكات",
    "department": "هندسة الحاسب",
    "prerequisite": "هال ٣٠٣",
    "hours": 3
  },
  {
    "code": "هاب ٤٨١",
    "name": "هندسة تطبيقات الشبكة العنكبوتية المتطورة",
    "department": "هندسة البرمجيات",
    "prerequisite": "هاب ٣١٢, هاب ٣٨١",
    "hours": 3
  },
  {
    "code": "هاب ٤٨٣",
    "name": "تطوير تطبيقات الجوال",
    "department": "هندسة البرمجيات",
    "prerequisite": "عال ١١٣",
    "hours": 3
  },
  {
    "code": "هاب ٤٨٥",
    "name": "موضوعات مختارة في هندسة البرمجيات",
    "department": "هندسة البرمجيات",
    "prerequisite": "Complete 95 hours",
    "hours": 3
  },
  {
    "code": "نال ٤٨٥",
    "name": "معمل نظم تخطيط موارد المؤسسات",
    "department": "نظم المعلومات",
    "prerequisite": "نال ٣٨٥",
    "hours": 3
  },
  {
    "code": "هاب ٤٨٦",
    "name": "الحوسبة السحابية والبيانات الضخمة",
    "department": "هندسة البرمجيات",
    "prerequisite": "نال ٢٣٠، هال ٣٠٣",
    "hours": 3
  },
  {
    "code": "هاب ٤٨٨",
    "name": "هندسة النظم المعقدة",
    "department": "هندسة البرمجيات",
    "prerequisite": "Complete 95 hours",
    "hours": 3
  }
];

const LEVEL_KEYS = ["third","fourth","fifth","sixth","seventh","eighth"];

const DEFAULT_PLAN = {
  "third": [
    "فيز ١٠٣",
    "ريض ١٠٦",
    "عال ١١١",
    "ريض ١٥١"
  ],
  "fourth": [
    "فيز ١٠٤",
    "عال ١١٣",
    "هاب ٢١١",
    "ريض ٢٤٤",
    "هال ٣٠٣"
  ],
  "fifth": [
    "عال ٢١٢",
    "عال ٢٢٠",
    "هاب ٣١٢",
    "هاب ٣١٤"
  ],
  "sixth": [
    "عال ٢٢٧",
    "نال ٢٣٠",
    "هاب ٣٢١",
    "هاب ٣٣٣",
    "هاب ٣٨١"
  ],
  "seventh": [
    "سلم ١٠٧",
    "هاب ٤٣٤",
    "هاب ٤٤٤",
    "هاب ٤٧٧",
    "هاب ٤٨٢",
    "هاب ٤٩٦"
  ],
  "eighth": [
    "سلم ١٠٨",
    "هاب ٤٥٥",
    "هاب ٤٦٦",
    "هاب ٤٩٧",
    "هاب ٤٧٩"
  ]
};

module.exports = { courses, LEVEL_KEYS, DEFAULT_PLAN };
