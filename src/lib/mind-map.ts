/* ============================================================
   خريطة الحصة — فروع ثابتة ومفتاح تخزين مستقل عن معرّف الحصة
   منطق نقي: بلا React، بلا تخزين، بلا شبكة.
   ============================================================ */

import type { LessonDoc, MindMapBranch } from "@/components/workspace/types";

/** أسماء الفروع الخمسة — ثابتة لتوحيد العرض والطباعة */
export const BRANCH_LABELS = ["الأهداف", "المراحل", "الوسائل", "التقويم", "الدعم"] as const;

/** معرّفات الفروع — لا تتغير أبداً (المفاتيح المحفوظة تعتمد عليها) */
export const BRANCH_IDS = ["objectives", "stages", "materials", "assessment", "support"] as const;

/** أسماء مراحل تنفيذ الدرس — بترتيبها الرسمي الثابت */
export const STAGE_LABELS = ["افتتاح الدرس", "نمذجة", "ممارسة موجهة", "ممارسة مستقلة", "اختتام الدرس"] as const;

/** معرّفات جديدة ثابتة للفروع الخمسة المضافة — لا تتغير أبداً */
export const STAGE_IDS = ["stage-opening", "stage-modeling", "stage-guided", "stage-independent", "stage-closing"] as const;

/** كلمات التعرّف على كل مرحلة داخل النص الخام */
const STAGE_KEYS = ["افتتاح", "نمذجة", "ممارسة موجهة", "ممارسة مستقلة", "اختتام"] as const;

/** رتبة كل مرحلة — الأصغر أولاً (من الافتتاح إلى الاختتام) */
function stageRank(segment: string): number {
  if (segment.includes("اختتام")) return 90;
  if (segment.includes("افتتاح")) return 10;
  if (segment.includes("ممارسة موجهة")) return 30;
  if (segment.includes("ممارسة مستقلة")) return 40;
  if (segment.includes("نمذجة")) return 20;
  if (segment.includes("مراجعة")) return 50;
  if (segment.includes("النشاط الرئيسي") || segment.includes("أنشطة")) return 55;
  return 60; // أي مرحلة غير معروفة تبقى بعد المراجعة وقبل الاختتام
}

/**
 * يقرأ سلسلة المراحل الخام (stages_ar) ويُرجعها مرتّبة من الافتتاح للاختتام.
 * الفاصل الأساسي « · »، ونقبل أيضاً « • » والسطر الجديد.
 * الترتيب مستقر: المراحل ذات الرتبة نفسها تحافظ على ترتيبها الأصلي
 * (مهم لسلاسل «مراجعة الدرس 1 · مراجعة الدرس 2 · …»).
 */
export function orderedStageSegments(raw: string | undefined): string[] {
  const parts = (raw || "")
    .split(/[·•\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts
    .map((text, index) => ({ text, index }))
    .sort((a, b) => stageRank(a.text) - stageRank(b.text) || a.index - b.index)
    .map((x) => x.text);
}

/** الفروع الخمسة الجديدة: نص المرحلة المطابقة إن وُجدت، وإلا اسمها القياسي */
export function stageBranches(lesson: LessonDoc): MindMapBranch[] {
  const segments = orderedStageSegments(lesson.stages);
  return STAGE_IDS.map((id, i) => ({
    id,
    label: STAGE_LABELS[i],
    text: segments.find((s) => s.includes(STAGE_KEYS[i])) ?? STAGE_LABELS[i],
  }));
}

/**
 * دمج غير مدمّر: يبقي كل فرع محفوظ كما هو (id/label/text/ترتيبه)،
 * ويضيف فقط الفروع الخمسة الجديدة الناقصة. لا يحفظ شيئاً في التخزين.
 */
export function withStageBranches(
  saved: MindMapBranch[],
  lesson: LessonDoc
): MindMapBranch[] {
  const existing = new Set(saved.map((b) => b.id));
  const missing = stageBranches(lesson).filter((b) => !existing.has(b.id));
  return [...saved, ...missing];
}

/**
 * مفتاح الخريطة: التاريخ + الحصة + الفوج.
 * مستقل عن معرّف الحصة كي تبقى الخريطة بعد «أعد التوليد».
 */
export function mindMapKey(date: string, lesson: LessonDoc): string {
  return [date, lesson.periodId, lesson.groupLabel || "-"].join("|");
}

/** الفروع الأولية مشتقة من حقول الحصة — تُملأ تلقائياً بلا كتابة */
export function defaultBranches(lesson: LessonDoc): MindMapBranch[] {
  const seed = [
    lesson.objectives || "",
    lesson.stages || "",
    lesson.materials || "",
    "",
    "",
  ];
  /* الفروع الخمسة الأصلية + خمس مراحل تنفيذ الدرس بترتيبها الصحيح */
  return [
    ...BRANCH_IDS.map((id, i) => ({ id, label: BRANCH_LABELS[i], text: seed[i] })),
    ...stageBranches(lesson),
  ];
}
