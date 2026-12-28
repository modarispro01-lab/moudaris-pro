"use client";

import { Fragment } from "react";
import type { HolidayNotice, MemoLesson, MemoState, TemplateConfig } from "./types";
import { ArrowLeftRight, CalendarOff, Coffee, Flag, Info, MoonStar } from "lucide-react";
import { genderLabel } from "@/lib/gender";
import {
  breaksCountLabel,
  cx,
  durationLabel,
  fieldLabel,
  lessonBreakMinutes,
  lessonsCountLabel,
} from "./types";
import {
  breaksCountTextInLang,
  columnLabelInLang,
  durationLabelInLang,
  fieldLabelInLang,
  formatLongDateInLang,
  groupLabelInLang,
  holidayLeadInLang,
  lessonCountTextInLang,
  levelLabelInLang,
  localizeMetaValue,
  periodLabelInLang,
  signatureLabelInLang,
  templateTitleInLang,
  transitionMinutesTextInLang,
  tr,
  type MemoLanguage,
} from "@/lib/memo-language";

interface Props {
  memo: MemoState;
  template: TemplateConfig;
  lang?: MemoLanguage;
}

function valueOrDash(value: string): string {
  return value.trim() ? value : "—";
}

/** الأيقونة حسب نوع التوقف */
function holidayIcon(kind: HolidayNotice["kind"]) {
  if (kind === "religious-holiday") return MoonStar;
  if (kind === "school-vacation") return CalendarOff;
  if (kind === "official-holiday") return Flag;
  return Info;
}

/** شارات الأيام غير الدراسية المتتالية داخل خانة الملاحظات */
function HolidayBadges({
  notices,
  lang,
}: {
  notices: HolidayNotice[];
  lang: MemoLanguage;
}) {
  const shown = notices.slice(0, 4);
  return (
    <div className={cx("ms-holiday", "ms-holiday-n" + Math.min(shown.length, 3))}>
      {shown.map((notice, index) => {
        const Icon = holidayIcon(notice.kind);
        const dateText = notice.endDate
          ? tr(
              lang,
              `من ${formatLongDateInLang(notice.date, lang)} إلى ${formatLongDateInLang(notice.endDate, lang)}`,
              `du ${formatLongDateInLang(notice.date, lang)} au ${formatLongDateInLang(notice.endDate, lang)}`
            )
          : formatLongDateInLang(notice.date, lang);
        return (
          <div key={notice.date} className={cx("ms-holiday-row", "ms-holiday-" + notice.kind)}>
            <span className="ms-holiday-icon" aria-hidden="true">
              <Icon size={10} strokeWidth={2.4} />
            </span>
            <b className="ms-holiday-lead">
              {index === 0
                ? holidayLeadInLang(notice.kind, notice.tomorrow, lang)
                : tr(lang, "ثم", "puis")}
            </b>
            <span className="ms-holiday-label">{notice.label}</span>
            <span className="ms-holiday-date">{dateText}</span>
          </div>
        );
      })}
    </div>
  );
}

function ContentCell({
  lesson,
  template,
  lang,
}: {
  lesson: MemoLesson;
  template: TemplateConfig;
  lang: MemoLanguage;
}) {
  const objectivesLabel = fieldLabelInLang(template, "objectives", lang, "الأهداف", "Objectifs");
  const stagesLabel = fieldLabelInLang(template, "stages", lang, "المراحل", "Étapes");
  return (
    <div className="ms-content">
      <div className="ms-topic">{valueOrDash(lesson.topic)}</div>
      {lesson.objectives.trim() ? (
        <div className="ms-subline">
          <span>{objectivesLabel}:</span> {lesson.objectives}
        </div>
      ) : null}
      {lesson.stages.trim() ? (
        <div className="ms-subline">
          <span>{stagesLabel}:</span> {lesson.stages}
        </div>
      ) : null}
    </div>
  );
}

function lessonRow(
  lesson: MemoLesson,
  template: TemplateConfig,
  index: number,
  lang: MemoLanguage
) {
  return (
    <tr key={lesson.id} className={cx("ms-lesson-row", index % 2 === 0 ? "ms-row-even" : "")}>
      {template.tableColumns.map((column) => {
        if (column.kind === "timeRange") {
          return (
            <td key={column.key} className="ms-center ms-time">
              <span dir="ltr">
                {lesson.timeFrom || "—"} — {lesson.timeTo || "—"}
              </span>
            </td>
          );
        }
        if (column.kind === "duration") {
          return (
            <td key={column.key} className="ms-center ms-duration">
              {lang === "fr"
                ? durationLabelInLang(lesson.timeFrom, lesson.timeTo, lang)
                : durationLabel(lesson.timeFrom, lesson.timeTo)}
            </td>
          );
        }
        if (column.kind === "content") {
          return (
            <td key={column.key}>
              <ContentCell lesson={lesson} template={template} lang={lang} />
            </td>
          );
        }
        if (column.key === "section") {
          const levelText = lang === "fr"
            ? levelLabelInLang(lesson.levelNumber, lesson.levelLabel, lang)
            : lesson.levelLabel;
          const groupText = lang === "fr"
            ? groupLabelInLang(lesson.groupLabel || "", lang)
            : lesson.groupLabel;
          if (lesson.levelLabel || lesson.groupLabel) {
            return (
              <td key={column.key} className="ms-center ms-level-cell">
                <span className="ms-level-name">
                  {levelText || valueOrDash(lesson.section)}
                </span>
                {groupText ? (
                  <span className="ms-group-name">{groupText}</span>
                ) : null}
                {lesson.section.trim() ? (
                  <span className="ms-section-name">{lesson.section}</span>
                ) : null}
              </td>
            );
          }
          return (
            <td key={column.key} className="ms-center">
              {valueOrDash(lesson.section)}
            </td>
          );
        }
        if (column.key === "component") {
          const axis = lesson.componentAxis?.trim() ?? "";
          const componentText =
            lang === "fr" ? localizeMetaValue(lesson.component, lang) : lesson.component;
          return (
            <td key={column.key} className="ms-center">
              <span className="ms-component">
                <span className="ms-component-name">
                  {valueOrDash(componentText)}
                </span>
                {axis ? <span className="ms-component-axis">{axis}</span> : null}
              </span>
            </td>
          );
        }
        if (column.key === "session") {
          return (
            <td key={column.key} className="ms-center">
              {valueOrDash(localizeMetaValue(lesson.session, lang))}
            </td>
          );
        }
        if (column.key === "rj") {
          return (
            <td key={column.key} className="ms-center">
              {valueOrDash(lesson.rj)}
            </td>
          );
        }
        return <td key={column.key} />;
      })}
    </tr>
  );
}

function blankRow(template: TemplateConfig, rowKey: string) {
  return (
    <tr key={rowKey} className="ms-blank-row" aria-hidden="true">
      {template.tableColumns.map((column) => (
        <td key={column.key}>&nbsp;</td>
      ))}
    </tr>
  );
}

/** عتبة اعتبار الفجوة استراحة حقيقية بدل انتقال قصير (بالدقائق) */
const BREAK_MINUTES_THRESHOLD = 9;

function breakRow(lesson: MemoLesson, template: TemplateConfig, lang: MemoLanguage) {
  const minutes = lessonBreakMinutes(lesson);
  if (!minutes) return null;
  /* فجوة 10 دقائق فأكثر = استراحة، فجوة 5 دقائق = انتقال بين الحصتين */
  const isBreak = minutes > BREAK_MINUTES_THRESHOLD;
  const Icon = isBreak ? Coffee : ArrowLeftRight;
  return (
    <tr
      key={`${lesson.id}-break`}
      className={cx("ms-break-row", isBreak ? "ms-break-row-long" : "ms-break-row-short")}
    >
      <td colSpan={template.tableColumns.length}>
        <span className="ms-break-inner">
          <Icon className="ms-break-icon" size={9} strokeWidth={2.4} aria-hidden="true" />
          <b>
            {isBreak
              ? tr(lang, "استراحة", "Récréation")
              : tr(lang, "الانتقال بين الحصتين", "Transition entre les séances")}
          </b>
          <i aria-hidden="true" />
          <em>{transitionMinutesTextInLang(minutes, lang)}</em>
        </span>
      </td>
    </tr>
  );
}

function dismissalRow(time: string, template: TemplateConfig, lang: MemoLanguage) {
  return (
    <tr className="ms-dismissal-row">
      <td colSpan={template.tableColumns.length}>
        <span className="ms-dismissal-inner">
          <b>{tr(lang, "الخروج", "Sortie")}</b>
          <i aria-hidden="true" />
          <em dir="ltr">{time || "—"}</em>
        </span>
      </td>
    </tr>
  );
}

export default function MemoSheet({ memo, template, lang = "ar" }: Props) {
  const isFr = lang === "fr";
  const lessons = memo.lessons;
  const period = memo.period;
  const blockTitle = periodLabelInLang(template, period, lang);
  const breakCount = lessons.filter((lesson) => lessonBreakMinutes(lesson) > 0).length;
  const hasLevels = lessons.some(
    (lesson) => !!lesson.levelLabel || !!lesson.groupLabel
  );
  const lastLesson = lessons[lessons.length - 1];
  const showDismissal = !!memo.showDismissal && !!lastLesson;
  const dismissalTime = lastLesson?.timeTo || "";
  const blankRows = Math.max(
    0,
    8 - lessons.length - breakCount - (showDismissal ? 1 : 0)
  );
  const meta = [
    {
      key: "date",
      label: fieldLabelInLang(template, "date", lang, "التاريخ", "Date"),
      value: formatLongDateInLang(memo.date, lang),
      wide: true,
    },
    {
      key: "stage",
      label: tr(lang, "المرحلة", "Étape"),
      value: valueOrDash(localizeMetaValue(memo.stage, lang)),
      wide: false,
    },
    {
      key: "week",
      label: fieldLabelInLang(template, "week", lang, "الأسبوع", "Semaine"),
      value: valueOrDash(localizeMetaValue(memo.week, lang)),
      wide: false,
    },
    {
      key: "day",
      label: fieldLabelInLang(template, "day", lang, "اليوم", "Jour"),
      value: valueOrDash(localizeMetaValue(memo.day, lang)),
      wide: false,
    },
    {
      key: "level",
      label: tr(lang, "المستوى / المادة", "Niveau / Matière"),
      value: [localizeMetaValue(memo.level, lang), localizeMetaValue(memo.subject, lang)]
        .filter(Boolean)
        .join(" · "),
      wide: false,
    },
  ];

  return (
    <article
      className={cx("memo-sheet", isFr && "memo-sheet-fr")}
      dir={isFr ? "ltr" : "rtl"}
      lang={isFr ? "fr" : "ar"}
      aria-label={tr(lang, "معاينة المذكرة اليومية", "Aperçu de la fiche quotidienne")}
    >
      <header className="ms-head">
        <div className="ms-brand">
          <div className="ms-emblem" aria-hidden="true">
            <span>{isFr ? "M" : "م"}</span>
          </div>
          <div className="ms-brand-text">
            <p className="ms-kicker">
              {tr(lang, "وثيقة تربوية · التعليم الصريح", "Document pédagogique · Enseignement explicite")}
            </p>
            <h1>{templateTitleInLang(template, lang)}</h1>
            <p className="ms-subtitle">
              {[
                localizeMetaValue(memo.subject, lang),
                localizeMetaValue(memo.level, lang),
                localizeMetaValue(memo.stage, lang),
                blockTitle,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>
        <div className="ms-identity">
          <div>
            <span>{fieldLabelInLang(template, "institution", lang, "المؤسسة", "Établissement")}</span>
            <strong>{valueOrDash(memo.institution)}</strong>
          </div>
          <div>
            <span>
              {isFr
                ? fieldLabelInLang(template, "teacher", lang, "الأستاذ(ة)", "Enseignant(e)")
                : genderLabel(fieldLabel(template, "teacher", "الأستاذ(ة)"), memo.genders?.teacher)}
            </span>
            <strong>{valueOrDash(memo.teacher)}</strong>
          </div>
          <div>
            <span>
              {fieldLabelInLang(template, "academicYear", lang, "الموسم الدراسي", "Année scolaire")}
            </span>
            <strong>{valueOrDash(memo.academicYear)}</strong>
          </div>
        </div>
      </header>

      <div className="ms-rule" aria-hidden="true">
        <i />
        <b />
        <i />
      </div>

      <section className="ms-meta" aria-label={tr(lang, "معطيات المذكرة", "Informations de la fiche")}>
        {meta.map((item) => (
          <div
            key={item.key}
            className={cx("ms-meta-item", item.wide && "is-wide")}
          >
            <span>{item.label}</span>
            <strong>{item.value}</strong>
          </div>
        ))}
      </section>

      <table className="ms-table">
        <colgroup>
          {template.tableColumns.map((column) => (
            <col key={column.key} style={{ width: column.width }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            {template.tableColumns.map((column) => (
              <th key={column.key}>
                {column.key === "section" && hasLevels
                  ? tr(lang, "المستوى / الفوج", "Niveau / Groupe")
                  : columnLabelInLang(column, lang)}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          <tr className="ms-block">
            <td colSpan={template.tableColumns.length}>
              <span>
                {blockTitle}
                {memo.sessionNumber
                  ? tr(lang, ` · الحصة ${memo.sessionNumber}`, ` · Séance ${memo.sessionNumber}`)
                  : ""}
              </span>
              <em>
                {lessons.length
                  ? `${isFr ? lessonCountTextInLang(lessons.length, lang) : lessonsCountLabel(lessons.length)}${
                      breakCount
                        ? ` · ${isFr ? breaksCountTextInLang(breakCount, lang) : breaksCountLabel(breakCount)}`
                        : ""
                    }${
                      showDismissal
                        ? tr(lang, ` · الخروج ${dismissalTime}`, ` · Sortie ${dismissalTime}`)
                        : ""
                    }`
                  : tr(
                      lang,
                      "بدون حصص — استعمل الصفوف الفارغة",
                      "Aucune séance — utilisez les lignes vides"
                    )}
              </em>
            </td>
          </tr>
          {lessons.map((lesson, index) => (
            <Fragment key={lesson.id}>
              {lessonRow(lesson, template, index, lang)}
              {breakRow(lesson, template, lang)}
            </Fragment>
          ))}
          {Array.from({ length: blankRows }).map((_, index) =>
            blankRow(template, `blank-${period}-${index}`)
          )}
          {showDismissal ? dismissalRow(dismissalTime, template, lang) : null}
        </tbody>
      </table>

      {memo.showNotes ? (
        <section className="ms-notes">
          <div className="ms-notes-head">
            <span>{fieldLabelInLang(template, "notes", lang, "ملاحظات", "Notes")}</span>
            <i aria-hidden="true" />
          </div>
          {memo.nextHolidays?.length ? (
            <HolidayBadges notices={memo.nextHolidays} lang={lang} />
          ) : null}
          <div className={memo.notes.trim() ? "ms-notes-text" : "ms-notes-lines"}>
            {memo.notes.trim() || "\u00a0"}
          </div>
        </section>
      ) : null}

      <footer className="ms-footer">
        {memo.showSignatures ? (
          <div className="ms-signs">
            {template.signatures.map((signature) => {
              const name =
                signature.key === "teacher"
                  ? memo.teacher
                  : signature.key === "director"
                    ? memo.director
                    : memo.inspector;
              return (
                <div key={signature.key} className="ms-sign">
                  <span>
                    {isFr
                      ? signatureLabelInLang(signature, lang)
                      : genderLabel(signature.label_ar, memo.genders?.[signature.key])}
                  </span>
                  <strong>{valueOrDash(name)}</strong>
                  <em>{tr(lang, "التوقيع", "Signature")}</em>
                </div>
              );
            })}
          </div>
        ) : null}
        <div className="ms-credit">
          <span>
            {tr(
              lang,
              "أُعدّت بواسطة Modaris Pro — أداة المذكرة اليومية للتعليم الصريح",
              "Préparée avec Modaris Pro — outil de fiche quotidienne pour l'enseignement explicite"
            )}
          </span>
          <span>{tr(lang, "صفحة 1 / 1", "Page 1 / 1")}</span>
        </div>
      </footer>
    </article>
  );
}
