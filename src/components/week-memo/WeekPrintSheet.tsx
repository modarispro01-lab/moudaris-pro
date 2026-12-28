import type { CalendarOverrides, SkipReason, WeekDoc, TeacherProfile, MindMapBranch, MindMapDoc } from "@/components/workspace/types";
import { mindMapKey, withStageBranches } from "@/lib/mind-map";
import type { TemplateConfig } from "@/components/daily-memo/types";
import MemoSheet from "@/components/daily-memo/MemoSheet";
import { nextHolidaysAfter } from "@/lib/moroccan-calendar";
import { dayToMemoSheets } from "./week-day-to-memo";
import {
  formatLongDateInLang,
  localizeMetaValue,
  tr,
  type MemoLanguage,
} from "@/lib/memo-language";

const DAY_ORDER = ["mon","tue","wed","thu","fri","sat"];

export interface WeekPrintSheetProps {
  weeks: WeekDoc[];
  /** طباعة المرحلة كاملة: بلا خرائط ذهنية */
  includeMindMaps?: boolean;
  profile: TeacherProfile;
  stageIndex: number;
  subjectNames: Record<string, string>;
  /** أكواد المواد التي تُعرض باسمها + محورها */
  axisSubjectCodes?: string[];
  template: TemplateConfig;
  mindMaps: Record<string, MindMapDoc>;
  /** الرزمة الدراسية — لحساب إشعار العطلة وقت الطباعة */
  calendar: CalendarOverrides;
  /** لغة المذكرة المطبوعة: العربية أو الفرنسية */
  lang?: MemoLanguage;
}

interface MindMapPage {
  key: string;
  date: string;
  topic: string;
  subject: string;
  level: string;
  group: string;
  branches: MindMapBranch[];
}

export default function WeekPrintSheet({ weeks, profile, stageIndex, subjectNames, axisSubjectCodes = [], template, mindMaps, calendar, includeMindMaps = true, lang = "ar" }: WeekPrintSheetProps) {
  const isFr = lang === "fr";
  const localizedSubjectNames = isFr
    ? Object.fromEntries(
        Object.entries(subjectNames).map(([id, name]) => [
          id,
          localizeMetaValue(name, lang),
        ])
      )
    : subjectNames;

  /* أسباب التخطي الفعلية من الأسابيع المطبوعة — أدق من الرزمة */
  const knownSkips: Record<string, SkipReason> = {};
  for (const week of weeks) {
    for (const day of week.days) {
      if (day.skip) knownSkips[day.date] = day.skip;
    }
  }

  const sheets = weeks.flatMap((week) =>
    week.days
      .filter((d) => !d.skip)
      .flatMap((day) =>
        dayToMemoSheets(day, {
          profile,
          weekNumber: day.weekNumber ?? week.weekNumber,
          stageIndex,
          subjectNames: localizedSubjectNames,
          axisSubjectCodes,
          dayOrdinal: (day.cycleDay ?? DAY_ORDER.indexOf(day.dayId) + 1) - 1,
          nextHolidays: nextHolidaysAfter(day.date, calendar, knownSkips),
          lang,
        })
      )
  );

  /* صفحات الخريطة: حصة واحدة = صفحة واحدة.
     لا تُطبع إلا الخرائط المحفوظة فعلاً وفيها نص — الحصة بلا خريطة = بلا صفحة. */
  const mindMapPages: MindMapPage[] = [];
  /* الخرائط في طباعة الأسبوع فقط — لا تُطبع في طباعة المرحلة كاملة */
  const mmDays = includeMindMaps
    ? weeks.flatMap((w) => w.days).filter((day) => !day.skip)
    : [];
  for (const day of mmDays) {
    for (const lesson of day.lessons) {
      const doc = mindMaps[mindMapKey(day.date, lesson)];
      if (!doc) continue;
      /* حتى الخريطة القديمة المحفوظة تُطبع بفروع المراحل الخمسة المضافة */
      const filled = withStageBranches(doc.branches, lesson).filter((b) => b.text.trim());
      if (filled.length === 0) continue;
      mindMapPages.push({
        key: "mm-" + day.date + "-" + lesson.id,
        date: day.date,
        topic: lesson.topic,
        subject: subjectNames[lesson.subjectId] || lesson.subjectCode || "",
        level: lesson.levelLabel,
        group: lesson.groupLabel,
        branches: filled,
      });
    }
  }

  return (
    <div className="wm-print print-document" dir={isFr ? "ltr" : "rtl"}>
      {sheets.map((s) => (
        <div className="wm-print-page" key={s.key}>
          <MemoSheet memo={s.memo} template={template} lang={lang} />
        </div>
      ))}

      {mindMapPages.map((p) => (
        <div className="wm-print-page" key={p.key}>
          <section className="wm-mm-sheet" dir={isFr ? "ltr" : "rtl"}>
            <h2 className="wm-mm-sheet-title">
              {tr(lang, "الخريطة الذهنية", "Carte mentale")} — {p.subject}
            </h2>
            <div className="wm-mm-sheet-meta">
              {formatLongDateInLang(p.date, lang)} · {p.level}
              {p.group ? " · " + p.group : ""}
            </div>
            <div className="wm-mm-sheet-center">{p.topic || tr(lang, "بدون موضوع", "Sans sujet")}</div>
            <div className="wm-mm-sheet-grid">
              {p.branches.map((b) => (
                <div className="wm-mm-sheet-node" key={b.id}>
                  <h3>{b.label}</h3>
                  <p>{b.text}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      ))}
    </div>
  );
}
