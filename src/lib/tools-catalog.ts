/**
 * كتالوج الأدوات — مصدر واحد للحقيقة.
 * يُستعمل في صفحة /tools، وفي /llms.txt، وفي Schema (WebApplication).
 * لا تُضِف هنا ألواناً أو أيقونات: تلك تفاصيل عرض تبقى في صفحة الأدوات.
 */
export type ToolStatus = "متاح الآن" | "قريباً";

export interface ToolMeta {
  id: string;
  title: string;
  description: string;
  status: ToolStatus;
  /** أدوات محمية بكلمة مرور: لا تُفهرس ولا تُعلن في llms.txt */
  isPrivate?: boolean;
}

export const TOOLS: ToolMeta[] = [
  {
    id: "daily-memo-support",
    title: "المذكرة اليومية — الدعم المكثف",
    description:
      "المذكرة اليومية الاحترافية لفترة الدعم المكثف: عربية وفرنسية ورياضيات لجميع المستويات، مع طباعة A4.",
    status: "متاح الآن",
  },
  {
    id: "daily-memo-explicit",
    isPrivate: true,
    title: "المذكرة اليومية الاحترافية",
    description:
      "مذكرة يومية للتعليم الصريح في الرياضيات والنشاط العلمي: موضوع الدرس من التوزيع الرسمي، تعديل مباشر، وطباعة A4.",
    status: "متاح الآن",
  },
  {
    id: "mind-map",
    title: "الخريطة الذهنية للحصة",
    description:
      "المذكرة اليومية في شكل خريطة ذهنية: عربية · فرنسية · رياضيات، وفق مراحل التعليم الصريح.",
    status: "متاح الآن",
  },
  {
    id: "emploi-du-temps",
    title: "مولد استعمال الزمن - الدعم المكثف",
    description: "نظم حصصك الأسبوعية بسهولة مع قوالب جاهزة.",
    status: "متاح الآن",
  },
  {
    id: "timetable-generator",
    isPrivate: true,
    title: "مولّد استعمال الزمن — التعليم الصريح",
    description: "ابرمج كل يوم على حدة: توقيت حرّ لكل حصة ومواد مستقلة، مع طباعة A4.",
    status: "متاح الآن",
  },
  {
    id: "week-memo",
    isPrivate: true,
    title: "مذكرة الأسبوع الكاملة",
    description:
      "مذكرة أسبوعية كاملة مولّدة من استعمال الزمن: كل الأيام في شاشة واحدة قابلة للتعديل، مع طباعة A4 رسمية.",
    status: "متاح الآن",
  },
  {
    id: "cover-generator",
    title: "واجهات وأغلفة الملفات",
    description: "صمّم واجهة ملفّك التربوي بألوان متعددة، جاهزة للطباعة A4.",
    status: "متاح الآن",
  },
  {
    id: "cumulative-dossier",
    title: "الملف التراكمي",
    description: "غلاف وفهرس وفواصل مرقّمة لكل أقسام ملفّك التراكمي.",
    status: "متاح الآن",
  },
  {
    id: "teacher-card",
    title: "البطاقة الشخصية للأستاذ",
    description: "بطاقة رسمية بالعربية والفرنسية: شخصية وإدارية ومهنية.",
    status: "متاح الآن",
  },
  {
    id: "grading-grid",
    title: "شبكات التنقيط والتفريغ",
    description: "نقط قسمك مع حساب تلقائي للمجموع والمعدل والرتبة.",
    status: "متاح الآن",
  },
  {
    id: "notes-generator",
    title: "مولّد الملاحظات التقديرية",
    description: "ملاحظات جاهزة لكل تلميذ حسب معدّله، بثلاث نبرات وقابلة للتعديل.",
    status: "متاح الآن",
  },
  {
    id: "certificates",
    title: "شواهد التقدير والتشجيع",
    description: "شهادة أنيقة لكل تلميذ: تفوّق، تقدير، مشاركة، مواظبة.",
    status: "متاح الآن",
  },
  {
    id: "name-tags",
    title: "بطاقات أسماء التلاميذ",
    description: "بطاقات طاولات القسم (Affichettes) جاهزة للقصّ والطباعة.",
    status: "متاح الآن",
  },
  {
    id: "classroom-rules",
    title: "ميثاق وقوانين القسم",
    description: "ملصق ملوّن بقواعد القسم قابلة للتعديل، جاهز للتعليق.",
    status: "متاح الآن",
  },
  {
    id: "ai-generator",
    title: "مولد الجذاذات بالذكاء الاصطناعي",
    description: "دع الذكاء الاصطناعي يقترح عليك أنشطة وأهدافاً للدرس.",
    status: "قريباً",
  },
];

/** الأدوات العامة المتاحة فعلاً — ما يُعلن للزواحف ومحرّكات الإجابة */
export const PUBLIC_TOOLS = TOOLS.filter(
  (tool) => tool.status === "متاح الآن" && !tool.isPrivate
);

export const SITE_URL = "https://modarispro.com";

export function toolUrl(id: string): string {
  return `${SITE_URL}/tools/${id}`;
}
