import type { DayDoc, LessonDoc, TeacherProfile } from "@/components/workspace/types";
import type { HolidayNotice, MemoLesson, MemoState } from "@/components/daily-memo/types";
import {
  groupLabelInLang,
  levelLabelInLang,
  localizeMetaValue,
  tr,
  type MemoLanguage,
} from "@/lib/memo-language";

/** الأسماء الترتيبية لأيام الدراسة */
const ORDINALS = ["اليوم الأول","اليوم الثاني","اليوم الثالث","اليوم الرابع","اليوم الخامس","اليوم السادس"];

export interface WeekSheet {
  key: string;
  memo: MemoState;
}

interface Options {
  profile: TeacherProfile;
  weekNumber: number;
  stageIndex: number;
  subjectNames: Record<string, string>;
  /** أكواد المواد التي تُعرض باسمها + محورها (من config.componentAxisSubjects) */
  axisSubjectCodes?: string[];
  dayOrdinal: number;
  /** إشعارات الأيام غير الدراسية المتتالية إن وُجدت */
  nextHolidays?: HolidayNotice[];
  /** لغة المذكرة المطبوعة: العربية أو الفرنسية */
  lang?: MemoLanguage;
}

/** خانتا المكوّن والمحور: مادة ذات محور تُعرض باسمها والمحور أسفلها.
    تدعم أيضًا الأسابيع المحفوظة قبل الإصلاح حيث كان المحور موضوعًا في خانة المكوّن. */
function componentCells(
  lesson: LessonDoc,
  opts: Options
): { component: string; componentAxis: string } {
  const lang = opts.lang ?? "ar";
  const localize = (value: string) => (lang === "fr" ? localizeMetaValue(value, lang) : value);
  const isAxisSubject =
    !!lesson.subjectCode && (opts.axisSubjectCodes ?? []).includes(lesson.subjectCode);
  if (!isAxisSubject) {
    return { component: localize(lesson.component), componentAxis: "" };
  }
  const storedAxis = (lesson.componentAxis ?? "").trim();
  /* سجل قديم: الحقل غير موجود إطلاقًا → المحور كان في خانة المكوّن */
  const legacyAxis =
    lesson.componentAxis === undefined ? localize(lesson.component ?? "") : "";
  const axis = localize(storedAxis || legacyAxis);
  const name = localize(
    opts.subjectNames[lesson.subjectId] ||
      (lesson.component && lesson.component !== legacyAxis ? lesson.component : "") ||
      lesson.subjectCode ||
      ""
  );
  return { component: name, componentAxis: axis };
}

/** يحوّل يوماً واحداً إلى ورقة رسمية لكل فترة (صباحية/مسائية) فيه */
export function dayToMemoSheets(day: DayDoc, opts: Options): WeekSheet[] {
  const blocks: Array<"morning" | "afternoon"> = ["morning", "afternoon"];
  const sheets: WeekSheet[] = [];
  const lang = opts.lang ?? "ar";
  const isFr = lang === "fr";
  for (const block of blocks) {
    const lessons = day.lessons.filter((l) => l.block === block);
    if (lessons.length === 0) continue;

    const levels = Array.from(
      new Set(
        lessons
          .map((l) =>
            isFr ? levelLabelInLang(l.levelNumber, l.levelLabel, lang) : l.levelLabel
          )
          .filter(Boolean)
      )
    );
    const subjects = Array.from(new Set(lessons.map((l) => opts.subjectNames[l.subjectId] || l.subjectCode || "").filter(Boolean)));
    const notes = lessons
      .filter((l) => (l.note ?? "").trim())
      .map((l) => `${l.timeFrom} — ${l.note}`)
      .join("\n");

    const memoLessons: MemoLesson[] = lessons.map((l) => ({
      id: l.id,
      block: l.block,
      timeFrom: l.timeFrom,
      timeTo: l.timeTo,
      section: "",
      subjectCode: l.subjectCode ?? undefined,
      ...componentCells(l, opts),
      topic: l.topic,
      objectives: l.objectives,
      stages: l.stages,
      session: l.sessionNumber ? String(l.sessionNumber) : "",
      rj: "",
      sourceLessonNumber: l.sessionOrdinal,
      sourceDayKey: day.dayId,
      breakMinutes: l.breakMinutes,
      levelNumber: l.levelNumber,
      levelLabel: isFr ? levelLabelInLang(l.levelNumber, l.levelLabel, lang) : l.levelLabel,
      groupLabel: isFr ? groupLabelInLang(l.groupLabel, lang) : l.groupLabel,
      sessionNumber: l.sessionNumber,
    }));

    sheets.push({
      key: `${day.date}-${block}`,
      memo: {
        institution: opts.profile.institution,
        teacher: opts.profile.teacher,
        director: opts.profile.director,
        inspector: opts.profile.inspector,
        academicYear: opts.profile.academicYear,
        genders: opts.profile.genders,
        level: levels.join(" · "),
        stage: tr(
          lang,
          `المرحلة رقم ${opts.stageIndex + 2}`,
          `Étape ${opts.stageIndex + 2}`
        ),
        subject: subjects
          .map((name) => (isFr ? localizeMetaValue(name, lang) : name))
          .join(" · "),
        date: day.date,
        unit: "",
        week: tr(lang, String(opts.weekNumber), `Semaine ${opts.weekNumber}`),
        day: tr(
          lang,
          ORDINALS[opts.dayOrdinal] ?? "",
          `Jour ${opts.dayOrdinal + 1}`
        ),
        section: "",
        notes,
        period: block,
        showNotes: true,
        showSignatures: true,
        showDismissal: false,
        nextHolidays: opts.nextHolidays,
        lessons: memoLessons,
      },
    });
  }
  return sheets;
}
