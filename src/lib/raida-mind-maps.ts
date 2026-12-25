/* ============================================================
   الخرائط الذهنية المدمجة للمدرسة الرائدة — المواد الأربعة
   الرياضيات · اللغة العربية · اللغة الفرنسية · النشاط العلمي
   تربط حصة «مذكرة الأسبوع» بصفحة الخطاطة الرسمية المطابقة لها
   (المستوى + المرحلة الثانية/الثالثة + الأسبوع + رقم الحصة).
   منطق نقي: بلا React، بلا شبكة.
   ============================================================ */

import mathData from "../data/mind-maps/riyadiyat";
import arabicData from "../data/mind-maps/arabic";
import frenchData from "../data/mind-maps/french";
import scienceData from "../data/mind-maps/science";
import type { WeekDoc } from "@/components/workspace/types";

interface RaidaPack {
  subjectCode: string;
  subjectName: string;
  assetsBase: string;
  maps: Record<string, string>;
  notices: Record<string, number>;
}

const PACKS: RaidaPack[] = [mathData, arabicData, frenchData, scienceData];
const PACK_BY_CODE: Record<string, RaidaPack> = Object.fromEntries(
  PACKS.map((pack) => [pack.subjectCode, pack])
);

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
  /** موضع الأسبوع داخل المرحلة (1..6) */
  weekNumber?: number | null;
  /** رقم الحصة الأسبوعية (1..6) */
  sessionNumber: number;
}

/** بيانات الخريطة المتوفرة للعرض */
export interface RaidaMindMapFound {
  status: "found";
  src: string;
  alt: string;
  subjectName: string;
  levelLabel: string;
  stageLabel: string;
  weekLabel: string;
  sessionNumber: number;
}

/** حصة ضمن نطاق المادة (المرحلة الثانية/الثالثة) لكن الخطاطة غير متوفرة */
export interface RaidaMindMapMissing {
  status: "missing";
  reason: "notice" | "not-published";
  subjectName: string;
  levelLabel: string;
  stageLabel: string;
  weekLabel: string;
  sessionNumber: number;
}

export type RaidaMindMapResult = RaidaMindMapFound | RaidaMindMapMissing;

/** تحديد رمز المادة: من الرمز أولاً، ثم من اسم المادة للأسابيع المحفوظة قديماً */
function resolveSubjectCode(input: RaidaMindMapInput): string | null {
  const code = (input.subjectCode || "").trim();
  if (code) return PACK_BY_CODE[code] ? code : null;
  const name = (input.subjectName || "").trim();
  if (!name) return null;
  if (name.includes("رياضيات")) return "math";
  if (name.includes("العربية") || name.includes("عربية")) return "arabic";
  if (name.includes("الفرنسية") || name.includes("فرنسي")) return "french";
  if (name.includes("العلمي") || name.includes("علمي") || name.includes("علوم")) return "science";
  return null;
}

/**
 * البحث عن الخطاطة الذهنية الرسمية لحصة من المواد المدعومة.
 * تُرجع null إذا كانت المادة أو المرحلة خارج نطاق حزم المدرسة الرائدة الحالية.
 */
export function findRaidaMindMap(
  input: RaidaMindMapInput
): RaidaMindMapResult | null {
  const code = resolveSubjectCode(input);
  if (!code) return null;
  const pack = PACK_BY_CODE[code];

  /* المرحلة المعروضة = stageIndex + 2 (0 → الثانية، 1 → الثالثة) */
  const stageNumber = input.stageIndex + 2;
  if (stageNumber !== 2 && stageNumber !== 3) return null;

  const level = Math.round(input.levelNumber);
  const week = Math.round(Number(input.weekNumber ?? 0));
  const session = Math.round(Number(input.sessionNumber ?? 0));
  if (level < 1 || level > 6) return null;
  if (!WEEK_WORDS[week] || session < 1 || session > 6) return null;

  const levelLabel = LEVEL_LABELS[level] || input.levelLabel || "";
  const stageLabel = STAGE_LABELS[stageNumber];
  const weekLabel = `الأسبوع ${WEEK_WORDS[week]}`;
  const key = `${level}|${stageNumber}|${week}|${session}`;
  const rel = pack.maps[key];

  if (rel) {
    return {
      status: "found",
      src: `${pack.assetsBase}/${rel}`,
      alt: `الخريطة الذهنية — ${pack.subjectName} — ${levelLabel} — الحصة ${session} — ${weekLabel} — ${stageLabel}`,
      subjectName: pack.subjectName,
      levelLabel,
      stageLabel,
      weekLabel,
      sessionNumber: session,
    };
  }

  return {
    status: "missing",
    reason: key in pack.notices ? "notice" : "not-published",
    subjectName: pack.subjectName,
    levelLabel,
    stageLabel,
    weekLabel,
    sessionNumber: session,
  };
}

/** خيارات تجميع خرائط أسبوع أو مرحلة كاملة للطباعة */
export interface CollectRaidaMapsOptions {
  stageIndex: number;
  /** اسم كل مادة حسب معرّفها في استعمال الزمن */
  subjectNames: Record<string, string>;
}

/**
 * يجمع الخطاطات الرسمية المتوفرة لحصص أسابيع معيّنة (أسبوع واحد أو المرحلة كاملة)
 * بترتيب الأيام والحصص، دون تكرار، ويتجاهل الحصص غير المنشورة.
 */
export function collectRaidaMapsFromWeeks(
  weeks: WeekDoc[],
  opts: CollectRaidaMapsOptions
): RaidaMindMapFound[] {
  const maps: RaidaMindMapFound[] = [];
  const seen = new Set<string>();
  for (const week of weeks) {
    for (const day of week.days) {
      if (day.skip) continue;
      const dayWeek = day.weekNumber ?? week.weekNumber ?? 1;
      for (const lesson of day.lessons) {
        const map = findRaidaMindMap({
          subjectCode: lesson.subjectCode,
          subjectName: opts.subjectNames[lesson.subjectId] || "",
          stageIndex: opts.stageIndex,
          levelNumber: lesson.levelNumber,
          levelLabel: lesson.levelLabel,
          weekNumber: lesson.contentWeek ?? dayWeek,
          sessionNumber: lesson.sessionNumber,
        });
        if (map?.status === "found" && !seen.has(map.src)) {
          seen.add(map.src);
          maps.push(map);
        }
      }
    }
  }
  return maps;
}
