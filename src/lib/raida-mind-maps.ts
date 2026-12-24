/* ============================================================
   الخرائط الذهنية المدمجة للمدرسة الرائدة — الرياضيات
   تربط حصة «مذكرة الأسبوع» بصفحة الخطاطة الرسمية المطابقة لها
   (المستوى + المرحلة الثانية/الثالثة + الأسبوع + رقم الحصة).
   منطق نقي: بلا React، بلا شبكة.
   ============================================================ */

import raidaData from "../data/mind-maps/riyadiyat";

/** أسماء المستويات كما تُعرض في الخطاطة */
const LEVEL_LABELS: Record<number, string> = {
  1: "المستوى الأول",
  2: "المستوى الثاني",
  3: "المستوى الثالث",
  4: "المستوى الرابع",
  5: "المستوى الخامس",
  6: "المستوى السادس",
};

/** أسماء المراحل المعروضة (تُطابق أرقام مراحل المذكرة: 2 و 3) */
const STAGE_LABELS: Record<number, string> = {
  2: "المرحلة الثانية",
  3: "المرحلة الثالثة",
};

/** الأسبوع التربوي داخل المرحلة (1..6) */
const WEEK_WORDS: Record<number, string> = {
  1: "الأول",
  2: "الثاني",
  3: "الثالث",
  4: "الرابع",
  5: "الخامس",
  6: "السادس",
};

/** مدخلات البحث عن خريطة الحصة */
export interface RaidaMindMapInput {
  subjectCode?: string | null;
  subjectName?: string;
  /** ترتيب المرحلة في المذكرة: 0 = المرحلة الثانية، 1 = المرحلة الثالثة */
  stageIndex: number;
  levelNumber: number;
  levelLabel?: string;
  /** الأسبوع التربوي لليوم (day.weekNumber) */
  weekNumber?: number | null;
  /** رقم الحصة الأسبوعية (1..5) */
  sessionNumber: number;
}

/** بيانات الخريطة المتوفرة للعرض */
export interface RaidaMindMapFound {
  status: "found";
  src: string;
  alt: string;
  levelLabel: string;
  stageLabel: string;
  weekLabel: string;
  sessionNumber: number;
}

/** حصة ضمن نطاق الرياضيات (المرحلة الثانية/الثالثة) لكن الخطاطة غير متوفرة */
export interface RaidaMindMapMissing {
  status: "missing";
  reason: "notice" | "not-published";
  levelLabel: string;
  stageLabel: string;
  weekLabel: string;
  sessionNumber: number;
}

export type RaidaMindMapResult = RaidaMindMapFound | RaidaMindMapMissing;

/** خريطة المادة المدمجة — مفاتيحها "المستوى|المرحلة|الأسبوع|الحصة" */
const MAPS: Record<string, string> = raidaData.maps;
const NOTICES: Record<string, number> = raidaData.notices;

/** هل الحصة تخص مادة الرياضيات؟ (نعتمد الرمز أولاً ثم الاسم للأسابيع القديمة) */
function isMathSubject(input: RaidaMindMapInput): boolean {
  if (input.subjectCode) return input.subjectCode === "math";
  return input.subjectName === "الرياضيات";
}

/**
 * البحث عن الخطاطة الذهنية الرسمية لحصة رياضيات.
 * تُرجع null إذا كانت المادة أو المرحلة خارج نطاق حزمة المدرسة الرائدة الحالية.
 */
export function findRaidaMindMap(
  input: RaidaMindMapInput
): RaidaMindMapResult | null {
  if (!isMathSubject(input)) return null;
  /* المرحلة المعروضة = stageIndex + 2 (0 → الثانية، 1 → الثالثة) */
  const stageNumber = input.stageIndex + 2;
  if (stageNumber !== 2 && stageNumber !== 3) return null;

  const level = Math.round(input.levelNumber);
  const week = Math.round(Number(input.weekNumber ?? 0));
  const session = Math.round(Number(input.sessionNumber ?? 0));
  if (level < 1 || level > 6) return null;
  if (!WEEK_WORDS[week] || session < 1 || session > 5) return null;

  const levelLabel = LEVEL_LABELS[level] || input.levelLabel || "";
  const stageLabel = STAGE_LABELS[stageNumber];
  const weekLabel = `الأسبوع ${WEEK_WORDS[week]}`;
  const key = `${level}|${stageNumber}|${week}|${session}`;
  const rel = MAPS[key];

  if (rel) {
    return {
      status: "found",
      src: `${raidaData.assetsBase}/${rel}`,
      alt: `الخريطة الذهنية — الرياضيات — ${levelLabel} — الحصة ${session} — ${weekLabel} — ${stageLabel}`,
      levelLabel,
      stageLabel,
      weekLabel,
      sessionNumber: session,
    };
  }

  return {
    status: "missing",
    reason: key in NOTICES ? "notice" : "not-published",
    levelLabel,
    stageLabel,
    weekLabel,
    sessionNumber: session,
  };
}
