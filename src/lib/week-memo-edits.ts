/* ============================================================
   حماية التعديلات اليدوية عند إعادة توليد مذكرة الأسبوع
   ------------------------------------------------------------
   عند ضغط «أعد التوليد» يُعاد بناء الأسبوع من استعمال الزمن
   والتوزيع الرسمي. هذا الملف يدمج الحقول التي عدّلها الأستاذ(ة)
   يدوياً (الموضوع، الأهداف، المراحل…) في الأسبوع الجديد بدل مسحها.
   المنطق نقي تماماً: بلا React ولا DOM ولا تخزين.
   ============================================================ */

import type {
  DayDoc,
  LessonDoc,
  LessonEditableField,
  WeekDoc,
} from "../components/workspace/types";

/** الحقول القابلة للتحرير في بطاقة الحصة — تُحفظ حرفياً كما كتبها الأستاذ(ة) */
const ALL_EDITABLE_FIELDS: LessonEditableField[] = [
  "timeFrom",
  "timeTo",
  "groupLabel",
  "component",
  "topic",
  "objectives",
  "stages",
  "materials",
  "note",
];
const EDITABLE_SET = new Set<string>(ALL_EDITABLE_FIELDS);

/** دمج الحقول اليدوية فقط مع إبقاء الحقول الأخرى من التوليد الجديد */
function applyManualFields(base: LessonDoc, old: LessonDoc): LessonDoc {
  const editedFields = (old.editedFields ?? []).filter((f): f is LessonEditableField =>
    EDITABLE_SET.has(f)
  );
  /* أسبوع محفوظ قبل إضافة editedFields: نحفظ كل الحقول القابلة للتحرير احتياطياً */
  const fields = editedFields.length ? editedFields : ALL_EDITABLE_FIELDS;
  const merged: LessonDoc = {
    ...base,
    edited: true,
    editedFields: [...fields],
  };
  for (const field of fields) {
    switch (field) {
      case "timeFrom": merged.timeFrom = old.timeFrom; break;
      case "timeTo": merged.timeTo = old.timeTo; break;
      case "groupLabel": merged.groupLabel = old.groupLabel; break;
      case "component": merged.component = old.component; break;
      case "topic": merged.topic = old.topic; break;
      case "objectives": merged.objectives = old.objectives; break;
      case "stages": merged.stages = old.stages; break;
      case "materials": merged.materials = old.materials; break;
      case "note": merged.note = old.note; break;
    }
  }
  return merged;
}

/** بصمة احتياطية للمطابقة إن تغيّر معرّف الحصة (مثلاً بعد تعديل ترتيب الفترات) */
function fallbackSignature(date: string, lesson: LessonDoc): string {
  return [
    date,
    lesson.subjectId,
    lesson.levelNumber,
    (lesson.groupLabel || "").trim(),
    lesson.sessionOrdinal,
  ].join("|");
}

/** هل التخطي يدوي (عطلة/غياب اختارهما الأستاذ)؟ تخطيات التقويم تُعاد من المولّد */
function isManualSkip(day: DayDoc): boolean {
  return day.skip?.kind === "manual-skip" || day.skip?.kind === "teacher-absence";
}

export interface PreserveWeekEditsResult {
  week: WeekDoc;
  /** عدد الحصص التي حُفظت تعديلاتها اليدوية */
  preservedLessons: number;
  /** عدد الأيام التي حُفظ تخطيها اليدوي */
  preservedDays: number;
}

/**
 * يدمج الحقول اليدوية من الأسبوع السابق في الأسبوع المولّد حديثاً.
 * - لا يُطابق إلا الحصص ذات المادة والمستوى نفسيهما (حتى لا ينتقل
 *   موضوع حصة إلى مادة أخرى بعد تغيير استعمال الزمن).
 * - الحصص غير المعدّلة تُؤخذ كما ولّدها المحرّك الرسمي.
 * - التخطي اليدوي (عطلة/غياب) يبقى ما لم يأتِ المولّد بتخطٍّ تقويمي.
 */
export function mergeManualEdits(
  generated: WeekDoc,
  previous: WeekDoc | null | undefined
): PreserveWeekEditsResult {
  if (!previous) {
    return { week: generated, preservedLessons: 0, preservedDays: 0 };
  }

  const editedById = new Map<string, LessonDoc>();
  const editedBySignature = new Map<string, LessonDoc[]>();
  for (const day of previous.days) {
    for (const lesson of day.lessons) {
      if (!lesson.edited) continue;
      editedById.set(lesson.id, lesson);
      const key = fallbackSignature(day.date, lesson);
      const queue = editedBySignature.get(key) ?? [];
      queue.push(lesson);
      editedBySignature.set(key, queue);
    }
  }

  const oldDayByDate = new Map(previous.days.map((day) => [day.date, day]));
  let preservedLessons = 0;
  let preservedDays = 0;

  const days: DayDoc[] = generated.days.map((day) => {
    const oldDay = oldDayByDate.get(day.date);
    let skip = day.skip;
    if (!skip && oldDay && isManualSkip(oldDay)) {
      skip = oldDay.skip;
      preservedDays += 1;
    }

    const lessons = day.lessons.map((lesson) => {
      const byId = editedById.get(lesson.id);
      const candidate =
        byId &&
        byId.subjectId === lesson.subjectId &&
        byId.levelNumber === lesson.levelNumber
          ? byId
          : undefined;
      let old = candidate;
      if (!old) {
        const queue = editedBySignature.get(fallbackSignature(day.date, lesson));
        if (
          queue?.length &&
          queue[0].subjectId === lesson.subjectId &&
          queue[0].levelNumber === lesson.levelNumber
        ) {
          old = queue.shift();
        }
      }
      if (!old) return lesson;

      preservedLessons += 1;
      return applyManualFields(lesson, old);
    });

    if (!skip && !oldDay) return { ...day, lessons };
    return { ...day, skip, lessons };
  });

  return {
    week: { ...generated, days },
    preservedLessons,
    preservedDays,
  };
}
