/* ============================================================
   لغة المذكرة اليومية / مذكرة الأسبوع — العربية أو الفرنسية
   منطق نقي مشترك بين الأداتين (بلا React وبلا تخزين مباشر
   عدا قراءة/كتابة إعداد اللغة في المتصفح).
   ============================================================ */

import type {
  MemoBlock,
  TableColumn,
  TemplateConfig,
  TemplateField,
  TemplateSignature,
} from "../components/daily-memo/types";

export type MemoLanguage = "ar" | "fr";

export const MEMO_LANGUAGE_KEY = "modaris:memo-language";

export function normalizeMemoLanguage(value: unknown): MemoLanguage {
  return value === "fr" ? "fr" : "ar";
}

/** نص حسب اللغة المختارة */
export function tr(lang: MemoLanguage, ar: string, fr: string): string {
  return lang === "fr" ? fr : ar;
}

export function readMemoLanguage(): MemoLanguage {
  if (typeof window === "undefined") return "ar";
  try {
    return normalizeMemoLanguage(window.localStorage.getItem(MEMO_LANGUAGE_KEY));
  } catch {
    return "ar";
  }
}

export function saveMemoLanguage(lang: MemoLanguage): void {
  try {
    window.localStorage.setItem(MEMO_LANGUAGE_KEY, lang);
  } catch {
    /* تجاهل حجب التخزين */
  }
}

/* ============================ ترتيب الأعداد بالحروف ============================ */

const ORD_AR_MASC: Record<string, number> = {
  الأول: 1, الثاني: 2, الثالث: 3, الرابع: 4, الخامس: 5, السادس: 6,
  السابع: 7, الثامن: 8, التاسع: 9, العاشر: 10, "الحادي عشر": 11, "الثاني عشر": 12,
};
const ORD_AR_FEM: Record<string, number> = {
  الأولى: 1, الثانية: 2, الثالثة: 3, الرابعة: 4, الخامسة: 5, السادسة: 6,
  السابعة: 7, الثامنة: 8, التاسعة: 9, العاشرة: 10, "الحادية عشرة": 11, "الثانية عشرة": 12,
};
const ORD_M = ["", "الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس", "السابع", "الثامن", "التاسع", "العاشر", "الحادي عشر", "الثاني عشر"];
const ORD_F = ["", "الأولى", "الثانية", "الثالثة", "الرابعة", "الخامسة", "السادسة", "السابعة", "الثامنة", "التاسعة", "العاشرة", "الحادية عشرة", "الثانية عشرة"];

function toNumber(token: string, fem = false): number | null {
  const clean = token.trim();
  if (/^\d+$/.test(clean)) return Number(clean);
  const map = fem ? ORD_AR_FEM : ORD_AR_MASC;
  return map[clean] ?? null;
}

/* ============================ أسماء المواد ============================ */

const SUBJECT_AR_FR: Record<string, string> = {
  "الرياضيات": "Mathématiques",
  "اللغة العربية": "Langue arabe",
  "اللغة الفرنسية": "Français",
  "الفرنسية": "Français",
  "النشاط العلمي": "Activité scientifique",
  "اللغة الأمازيغية": "Tamazight",
  "التربية الإسلامية": "Éducation islamique",
  "الاجتماعيات": "Sciences sociales",
  "التربية البدنية": "Éducation physique",
  "التربية الفنية": "Arts plastiques",
  "الحياة المدرسية": "Vie scolaire",
  "الحياة المدرسية — الدعم": "Vie scolaire — Soutien",
};
const SUBJECT_FR_AR: Record<string, string> = Object.fromEntries(
  Object.entries(SUBJECT_AR_FR).map(([ar, fr]) => [fr, ar])
);
const SUBJECT_CODE_FR: Record<string, string> = {
  math: "Mathématiques",
  arabic: "Langue arabe",
  french: "Français",
  science: "Activité scientifique",
  tamazight: "Tamazight",
};

/** اسم المادة بالفرنسية إن وُجد، وإلا يُترجم الاسم العربي المعروف */
export function subjectNameInLang(
  code: string | undefined | null,
  fallback: string,
  lang: MemoLanguage
): string {
  if (lang === "ar") return fallback;
  if (code && SUBJECT_CODE_FR[code]) return SUBJECT_CODE_FR[code];
  const name = fallback.trim();
  return SUBJECT_AR_FR[name] || localizeMetaValue(name, "fr");
}

/** اسم المستوى: Niveau N بالفرنسية، أو الاسم المخزّن بالعربية */
export function levelLabelInLang(
  levelNumber: number | undefined | null,
  fallback: string | undefined,
  lang: MemoLanguage
): string {
  if (lang === "ar") return fallback || (levelNumber ? `المستوى ${levelNumber}` : "");
  if (levelNumber && levelNumber >= 1 && levelNumber <= 12) {
    return `Niveau ${levelNumber}`;
  }
  return localizeMetaValue(fallback || "", "fr");
}

/** اسم الفوج بالفرنسية للأفواج القياسية مع إبقاء الأسماء المخصّصة */
export function groupLabelInLang(label: string, lang: MemoLanguage): string {
  if (lang === "ar") return label;
  return localizeMetaValue(label, "fr");
}

/** الترجمة المعروفة لقيم المعطيات القابلة للتحرير (مرحلة/أسبوع/يوم/حصة/مستوى/مادة/فوج) */
export function localizeMetaValue(value: string, lang: MemoLanguage): string {
  const original = value;
  const v = value.trim();
  if (!v) return original;
  /* قيم مركّبة مثل "المستوى الأول · المستوى الثاني" */
  if (v.includes(" · ")) {
    return v
      .split(" · ")
      .map((part) => localizeMetaValue(part, lang))
      .join(" · ");
  }

  /* أسماء المواد */
  if (lang === "fr" && SUBJECT_AR_FR[v]) return SUBJECT_AR_FR[v];
  if (lang === "ar" && SUBJECT_FR_AR[v]) return SUBJECT_FR_AR[v];

  if (lang === "fr") {
    let m = /^الأسبوع\s+(.+)$/.exec(v);
    if (m) {
      const n = toNumber(m[1], false);
      if (n) return `Semaine ${n}`;
    }
    m = /^المرحلة\s+(.+)$/.exec(v);
    if (m) {
      const n = toNumber(m[1], true);
      if (n) return `Étape ${n}`;
    }
    m = /^الفترة\s+(.+)$/.exec(v);
    if (m) {
      const n = toNumber(m[1], true);
      if (n) return `Période ${n}`;
    }
    m = /^اليوم التربوي\s+(.+)$/.exec(v);
    if (m) {
      const n = toNumber(m[1], false);
      if (n) return `Jour pédagogique ${n}`;
    }
    m = /^اليوم\s+(.+)$/.exec(v);
    if (m) {
      const n = toNumber(m[1], false);
      if (n) return `Jour ${n}`;
    }
    m = /^الحصة\s+(.+)$/.exec(v);
    if (m) {
      const n = toNumber(m[1], true) ?? toNumber(m[1], false);
      if (n) return `Séance ${n}`;
    }
    m = /^المستوى\s+(.+)$/.exec(v);
    if (m) {
      const n = toNumber(m[1], false);
      if (n) return `Niveau ${n}`;
    }
    m = /^الفوج\s+(.+)$/.exec(v);
    if (m) {
      const n = toNumber(m[1], false);
      if (n) return `Groupe ${n}`;
    }
    const weekdays: Record<string, string> = {
      "الاثنين": "Lundi", "الإثنين": "Lundi", "الثلاثاء": "Mardi", "الأربعاء": "Mercredi",
      "الخميس": "Jeudi", "الجمعة": "Vendredi", "السبت": "Samedi", "الأحد": "Dimanche",
    };
    if (weekdays[v]) return weekdays[v];
    if (v === "عطلة") return "Congé";
    if (v === "غياب الأستاذ") return "Absence de l'enseignant";
    if (v === "عطلة نهاية الأسبوع") return "Week-end";
    return original;
  }

  /* lang === "ar" */
  let m = /^Semaine\s+(\d+)$/i.exec(v);
  if (m) {
    const n = Number(m[1]);
    return `الأسبوع ${ORD_M[n] ?? n}`;
  }
  m = /^[ÉE]tape\s+(\d+)$/i.exec(v);
  if (m) {
    const n = Number(m[1]);
    return `المرحلة ${ORD_F[n] ?? n}`;
  }
  m = /^P[ée]riode\s+(\d+)$/i.exec(v);
  if (m) {
    const n = Number(m[1]);
    return `الفترة ${ORD_F[n] ?? n}`;
  }
  m = /^Jour p[ée]dagogique\s+(\d+)$/i.exec(v);
  if (m) {
    const n = Number(m[1]);
    return `اليوم التربوي ${ORD_M[n] ?? n}`;
  }
  m = /^Jour\s+(\d+)$/i.exec(v);
  if (m) {
    const n = Number(m[1]);
    return `اليوم ${ORD_M[n] ?? n}`;
  }
  m = /^S[ée]ance\s+(\d+)$/i.exec(v);
  if (m) {
    return `الحصة ${Number(m[1])}`;
  }
  m = /^Niveau\s+(\d+)$/i.exec(v);
  if (m) {
    const n = Number(m[1]);
    return `المستوى ${ORD_M[n] ?? n}`;
  }
  m = /^Groupe\s+(\d+)$/i.exec(v);
  if (m) {
    const n = Number(m[1]);
    return `الفوج ${ORD_M[n] ?? n}`;
  }
  const weekdays: Record<string, string> = {
    Lundi: "الاثنين", Mardi: "الثلاثاء", Mercredi: "الأربعاء",
    Jeudi: "الخميس", Vendredi: "الجمعة", Samedi: "السبت", Dimanche: "الأحد",
  };
  if (weekdays[v]) return weekdays[v];
  if (v === "Congé") return "عطلة";
  if (v === "Week-end") return "عطلة نهاية الأسبوع";
  return original;
}

/* ============================ التواريخ والمدد ============================ */

/** تاريخ طويل بالعربية أو الفرنسية */
export function formatLongDateInLang(iso: string, lang: MemoLanguage): string {
  if (!iso) return "—";
  const date = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat(lang === "fr" ? "fr-FR" : "ar-MA", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date);
  } catch {
    return iso;
  }
}

function timeToMin(value: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

export function formatDurationInLang(minutes: number | null, lang: MemoLanguage): string {
  if (!minutes || minutes <= 0) return "—";
  const h = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (lang === "fr") {
    if (!h) return `${rest} min`;
    if (!rest) return `${h} h`;
    return `${h} h ${rest} min`;
  }
  if (!h) return `${rest} د`;
  if (!rest) return `${h} س`;
  return `${h} س ${rest} د`;
}

export function durationLabelInLang(
  from: string,
  to: string,
  lang: MemoLanguage
): string {
  const a = timeToMin(from);
  const b = timeToMin(to);
  if (a == null || b == null || b <= a) return "—";
  return formatDurationInLang(b - a, lang);
}

export function lessonCountTextInLang(count: number, lang: MemoLanguage): string {
  if (lang === "fr") return `${count} séance${count > 1 ? "s" : ""}`;
  if (count === 1) return "حصة واحدة";
  if (count === 2) return "حصتان";
  if (count >= 3 && count <= 10) return `${count} حصص`;
  return `${count} حصة`;
}

export function breaksCountTextInLang(count: number, lang: MemoLanguage): string {
  if (lang === "fr") return `${count} transition${count > 1 ? "s" : ""}`;
  if (count === 1) return "انتقال واحد";
  if (count === 2) return "انتقالان";
  if (count >= 3 && count <= 10) return `${count} انتقالات`;
  return `${count} انتقالاً`;
}

export function transitionMinutesTextInLang(minutes: number, lang: MemoLanguage): string {
  if (lang === "fr") return `${minutes} min`;
  if (minutes === 1) return "دقيقة واحدة";
  if (minutes === 2) return "دقيقتان";
  if (minutes >= 3 && minutes <= 10) return `${minutes} دقائق`;
  return `${minutes} دقيقة`;
}

export function sessionTextInLang(sessionNumber: number, lang: MemoLanguage): string {
  return lang === "fr" ? `Séance ${sessionNumber}` : `الحصة ${sessionNumber}`;
}

/* ============================ تسميات القالب ============================ */

export function fieldLabelInLang(
  template: TemplateConfig,
  key: string,
  lang: MemoLanguage,
  fallbackAr = key,
  fallbackFr = fallbackAr
): string {
  const field = template.fields.find((item) => item.key === key);
  if (lang === "fr") return field?.label_fr || fallbackFr;
  return field?.label_ar || fallbackAr;
}

export function fieldPlaceholderInLang(
  field: TemplateField | undefined,
  lang: MemoLanguage,
  fallbackFr?: string
): string {
  if (!field) return "";
  if (lang === "ar") return field.placeholder_ar || "";
  return fallbackFr ?? "";
}

export function columnLabelInLang(column: TableColumn, lang: MemoLanguage): string {
  return lang === "fr" ? column.label_fr || column.label_ar : column.label_ar;
}

export function periodLabelInLang(
  template: TemplateConfig,
  period: MemoBlock,
  lang: MemoLanguage
): string {
  const block = template.blocks.find((item) => item.key === period);
  if (!block) {
    if (lang === "fr") return period === "morning" ? "Matin" : "Après-midi";
    return period === "morning" ? "الفترة الصباحية" : "الفترة المسائية";
  }
  return lang === "fr" ? block.label_fr || block.label_ar : block.label_ar;
}

export function signatureLabelInLang(
  signature: TemplateSignature,
  lang: MemoLanguage
): string {
  return lang === "fr" ? signature.label_fr || signature.label_ar : signature.label_ar;
}

export function templateTitleInLang(template: TemplateConfig, lang: MemoLanguage): string {
  return lang === "fr" ? template.title_fr || template.title_ar : template.title_ar;
}

/* ============================ قوائم الاختيار ============================ */

/** اسم المرحلة في القائمة (مع احترام إزاحة الترقيم المعتمدة في التطبيق) */
export function stageOptionLabelInLang(
  stage: { title_ar: string; title_fr?: string },
  index: number,
  lang: MemoLanguage
): string {
  if (lang === "ar") {
    const shifted: Record<string, string> = {
      "المرحلة الأولى": "المرحلة الثانية",
      "المرحلة الثانية": "المرحلة الثالثة",
      "المرحلة الثالثة": "المرحلة الرابعة",
      "المرحلة الرابعة": "المرحلة الخامسة",
      "المرحلة الخامسة": "المرحلة السادسة",
    };
    return shifted[stage.title_ar] ?? stage.title_ar;
  }
  /* مواد الفترات (الفرنسية) تُبقي عنوان الفترة الخاص بها */
  if (stage.title_ar.includes("الفترة")) {
    return stage.title_fr || `Période ${index + 1}`;
  }
  return `Étape ${index + 2}`;
}

/** اسم الأسبوع في القائمة */
export function weekOptionLabelInLang(
  week: { weekNumber: number; title_ar: string; title_fr?: string },
  lang: MemoLanguage
): string {
  if (lang === "ar") return week.title_ar;
  const fr = (week.title_fr || "").trim();
  return fr && !/[\u0600-\u06FF]/.test(fr) ? fr : `Semaine ${week.weekNumber}`;
}

export const STUDY_DAY_KEYS = [1, 2, 3, 4, 5, 6] as const;
export const STUDY_DAY_OPTIONS_AR = [
  "اليوم التربوي الأول", "اليوم التربوي الثاني", "اليوم التربوي الثالث",
  "اليوم التربوي الرابع", "اليوم التربوي الخامس", "اليوم التربوي السادس",
];
export const STUDY_DAY_OPTIONS_FR = [
  "Jour pédagogique 1", "Jour pédagogique 2", "Jour pédagogique 3",
  "Jour pédagogique 4", "Jour pédagogique 5", "Jour pédagogique 6",
];
export function studyDayOptionsInLang(lang: MemoLanguage): string[] {
  return lang === "fr" ? STUDY_DAY_OPTIONS_FR : STUDY_DAY_OPTIONS_AR;
}

/** تسمية نوع التوقف/العطلة */
export function holidayKindLabelInLang(
  kind: "official-holiday" | "religious-holiday" | "school-vacation" | "exam",
  lang: MemoLanguage
): string {
  if (lang === "fr") {
    if (kind === "official-holiday") return "Congé officiel";
    if (kind === "religious-holiday") return "Fête religieuse";
    if (kind === "school-vacation") return "Vacances scolaires";
    return "Examen";
  }
  if (kind === "official-holiday") return "عطلة رسمية";
  if (kind === "religious-holiday") return "عطلة دينية";
  if (kind === "school-vacation") return "عطلة مدرسية";
  return "امتحان";
}

/** مقدمة سطر الإشعار في خانة الملاحظات */
export function holidayLeadInLang(
  kind: "manual-skip" | "teacher-absence" | string,
  tomorrow: boolean,
  lang: MemoLanguage
): string {
  if (lang === "fr") {
    if (kind === "manual-skip") return tomorrow ? "Congé demain" : "Congé à venir";
    if (kind === "teacher-absence") return tomorrow ? "Absence demain" : "Absence à venir";
    return tomorrow ? "Congé demain" : "Congé à venir";
  }
  if (kind === "manual-skip") return tomorrow ? "غداً توقف" : "توقف قادم";
  if (kind === "teacher-absence") return tomorrow ? "غداً غياب" : "غياب قادم";
  return tomorrow ? "غداً عطلة" : "عطلة قادمة";
}
