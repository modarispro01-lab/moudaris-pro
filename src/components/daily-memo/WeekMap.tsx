"use client";

import {
  BookOpenCheck,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  CirclePlus,
  Info,
  Layers3,
  SpellCheck2,
} from "lucide-react";
import type {
  LevelData,
  LevelDay,
  LevelStage,
  LevelWeek,
  MemoSelection,
} from "./types";
import {
  cx,
  levelSessionCount,
  sessionLabel,
  sessionSources,
} from "./types";
import {
  levelLabelInLang,
  localizeMetaValue,
  sessionTextInLang,
  stageOptionLabelInLang,
  subjectNameInLang,
  tr,
  weekOptionLabelInLang,
  type MemoLanguage,
} from "@/lib/memo-language";

interface Props {
  level: LevelData;
  levels: LevelData[];
  stage: LevelStage;
  week: LevelWeek;
  selection: MemoSelection;
  subjects: Array<{ code: string; name: string }>;
  subjectCode: string;
  onSubjectChange: (code: string) => void;
  onLevelChange: (levelNumber: number) => void;
  onGo: (patch: Partial<MemoSelection>) => void;
  onAddSession: (
    day: LevelDay,
    levelNumber: number,
    sessionNumber: number,
    subjectCode: string
  ) => void;
  isAdded: (
    day: LevelDay,
    levelNumber: number,
    sessionNumber: number,
    subjectCode: string
  ) => boolean;
  lang?: MemoLanguage;
}

function kindClass(kind: LevelDay["kind"]): string {
  if (kind === "lesson") return "is-lesson";
  if (kind === "empty") return "is-empty";
  return "is-review";
}

export default function WeekMap({
  level,
  levels,
  stage,
  week,
  selection,
  subjects,
  subjectCode,
  onSubjectChange,
  onLevelChange,
  onGo,
  onAddSession,
  isAdded,
  lang = "ar",
}: Props) {
  const isFr = lang === "fr";
  const t = (ar: string, fr: string) => tr(lang, ar, fr);
  const stageIndex = level.stages.findIndex((item) => item.id === stage.id);
  const canPrev = stageIndex > 0;
  const canNext = stageIndex >= 0 && stageIndex < level.stages.length - 1;
  const sessionCount = levelSessionCount(level);
  const sessions = sessionSources(week, sessionCount);
  const subjectName =
    subjectNameInLang(
      subjectCode,
      subjects.find((subject) => subject.code === subjectCode)?.name || "",
      lang
    );

  const goStage = (delta: -1 | 1) => {
    const next = level.stages[stageIndex + delta];
    if (next) onGo({ stageId: next.id, weekNumber: next.weeks[0]?.weekNumber ?? 1 });
  };

  return (
    <aside className="memo-side">
      <section className="memo-panel memo-side-panel">
        <div className="memo-panel-head is-compact">
          <div className="memo-panel-title">
            <span className="memo-panel-icon">
              <CalendarDays className="h-4 w-4" />
            </span>
            <div>
              <h2>{t("حصص الأسبوع", "Séances de la semaine")}</h2>
              <p>
                {levels.length > 1
                  ? t(
                      `${subjectName} — اختر المستوى النشط ثم الحصة 1–${sessionCount} حسب استعمال زمنك. اليوم الفعلي مستقل ويُختار في الشريط العلوي.`,
                      `${subjectName} — choisissez le niveau actif puis la séance 1–${sessionCount} selon votre emploi du temps. Le jour effectif est indépendant et se choisit dans la barre supérieure.`
                    )
                  : t(
                      `${subjectName} — اختر الحصة 1–${sessionCount} حسب استعمال زمنك. اليوم الفعلي مستقل ويُختار في الشريط العلوي.`,
                      `${subjectName} — choisissez la séance 1–${sessionCount} selon votre emploi du temps. Le jour effectif est indépendant et se choisit dans la barre supérieure.`
                    )}
              </p>
            </div>
          </div>
        </div>

        {subjects.length > 1 ? (
          <div className="memo-subject-tabs">
            <span className="memo-level-tabs-label">{t("توزيع المادة", "Répartition de la matière")}</span>
            <div
              className="memo-level-tabs-list"
              role="tablist"
              aria-label={t("مادة خريطة الأسبوع", "Matière de la carte hebdomadaire")}
            >
              {subjects.map((subject) => (
                <button
                  key={subject.code}
                  type="button"
                  role="tab"
                  aria-selected={subject.code === subjectCode}
                  className={cx(
                    "memo-level-tab",
                    "memo-subject-tab",
                    subject.code === subjectCode && "is-active"
                  )}
                  onClick={() => onSubjectChange(subject.code)}
                  title={t(
                    `اعرض توزيع ${subjectNameInLang(subject.code, subject.name, lang)} في الخريطة`,
                    `Afficher la répartition de ${subjectNameInLang(subject.code, subject.name, lang)} dans la carte`
                  )}
                >
                  {subjectNameInLang(subject.code, subject.name, lang)}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {levels.length > 1 ? (
          <div className="memo-level-tabs">
            <span className="memo-level-tabs-label">{t("المستوى النشط", "Niveau actif")}</span>
            <div className="memo-level-tabs-list" role="tablist" aria-label={t("المستوى الحالي", "Niveau actuel")}>
              {levels.map((item) => (
                <button
                  key={item.level}
                  type="button"
                  role="tab"
                  aria-selected={item.level === selection.level}
                  className={cx(
                    "memo-level-tab",
                    item.level === selection.level && "is-active"
                  )}
                  onClick={() => onLevelChange(item.level)}
                >
                  {levelLabelInLang(item.level, item.levelLabel_ar, lang)}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div className="memo-stage-switch">
          <button
            type="button"
            className="memo-icon-btn"
            onClick={() => goStage(-1)}
            disabled={!canPrev}
            aria-label={t("المرحلة السابقة", "Étape précédente")}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <div className="memo-stage-current">
            <span>{levelLabelInLang(level.level, level.levelLabel_ar, lang)}</span>
            <strong>{stageOptionLabelInLang(stage, Math.max(0, stageIndex), lang)}</strong>
          </div>
          <button
            type="button"
            className="memo-icon-btn"
            onClick={() => goStage(1)}
            disabled={!canNext}
            aria-label={t("المرحلة التالية", "Étape suivante")}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>

        <div className="memo-stage-pills" role="tablist" aria-label={t("المراحل", "Étapes")}>
          {level.stages.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={item.id === stage.id}
              className={cx("memo-stage-pill", item.id === stage.id && "is-active")}
              onClick={() =>
                onGo({
                  stageId: item.id,
                  weekNumber: item.weeks[0]?.weekNumber ?? 1,
                })
              }
            >
              {item.number}
            </button>
          ))}
        </div>

        <div className="memo-week-pills" role="tablist" aria-label={t("الأسابيع", "Semaines")}>
          {stage.weeks.map((item) => {
            const shortLabel = isFr
              ? (item.title_fr || "").replace(/^Semaine\s+/i, "") || String(item.weekNumber)
              : item.title_ar.replace("الأسبوع ", "");
            return (
              <button
                key={item.weekNumber}
                type="button"
                role="tab"
                aria-selected={item.weekNumber === week.weekNumber}
                className={cx(
                  "memo-week-pill",
                  item.weekNumber === week.weekNumber && "is-active"
                )}
                onClick={() => onGo({ weekNumber: item.weekNumber })}
                title={weekOptionLabelInLang(item, lang)}
              >
                <b>{item.weekNumber}</b>
                <span>{shortLabel}</span>
              </button>
            );
          })}
        </div>

        <div className="memo-days" aria-label={t("حصص الأسبوع", "Séances de la semaine")}>
          {sessions.map(({ sessionNumber, day, repeated }) => {
            const active = sessionNumber === selection.sessionNumber;
            const added = isAdded(
              day,
              level.level,
              sessionNumber,
              subjectCode
            );
            return (
              <div
                key={sessionNumber}
                className={cx(
                  "memo-day-row",
                  "is-session",
                  active && "is-active",
                  kindClass(day.kind)
                )}
              >
                <button
                  type="button"
                  className="memo-day-main"
                  onClick={() => onGo({ sessionNumber })}
                  aria-current={active ? "true" : undefined}
                  title={t(
                    `${sessionLabel(sessionNumber)} — موضوعها من توزيع يوم ${day.label_ar}`,
                    `${sessionTextInLang(sessionNumber, lang)} — sujet issu de la répartition de ${day.label_fr || day.label_ar}`
                  )}
                >
                  <span className="memo-day-badge">{sessionNumber}</span>
                  <span className="memo-day-text">
                    <span className="memo-day-label">
                      {sessionTextInLang(sessionNumber, lang)}
                      <em>
                        {isFr ? day.label_fr || day.label_ar : day.label_ar}
                        {repeated ? t(" · متكرر", " · répété") : ""}
                      </em>
                    </span>
                    <span className="memo-day-topic">
                      {isFr ? day.content.topic_fr || day.content.topic_ar : day.content.topic_ar}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  className={cx("memo-day-add", added && "is-added")}
                  onClick={() =>
                    onAddSession(day, level.level, sessionNumber, subjectCode)
                  }
                  disabled={added}
                  title={
                    added
                      ? t(
                          `${sessionLabel(sessionNumber)} مضافة إلى المذكرة`,
                          `${sessionTextInLang(sessionNumber, lang)} ajoutée à la fiche`
                        )
                      : t(
                          `أضف ${sessionLabel(sessionNumber)} إلى المذكرة`,
                          `Ajouter ${sessionTextInLang(sessionNumber, lang)} à la fiche`
                        )
                  }
                  aria-label={
                    added
                      ? t(
                          `${sessionLabel(sessionNumber)} مضافة إلى المذكرة`,
                          `${sessionTextInLang(sessionNumber, lang)} ajoutée à la fiche`
                        )
                      : t(
                          `أضف ${sessionLabel(sessionNumber)} إلى المذكرة`,
                          `Ajouter ${sessionTextInLang(sessionNumber, lang)} à la fiche`
                        )
                  }
                >
                  {added ? <Check className="h-4 w-4" /> : <CirclePlus className="h-4 w-4" />}
                </button>
              </div>
            );
          })}
        </div>

        {!sessions.length ? (
          <p className="memo-side-note">
            <Info className="h-3.5 w-3.5" />
            {t(
              "لا توجد حصص في توزيع هذا الأسبوع. يمكنك إضافة حصة فارغة وكتابتها بنفسك.",
              "Aucune séance dans la répartition de cette semaine. Vous pouvez ajouter une séance vide et la rédiger vous-même."
            )}
          </p>
        ) : null}

        {level.dayPlanNote ? (
          <p className="memo-side-note">
            <Info className="h-3.5 w-3.5" />
            {localizeMetaValue(level.dayPlanNote, lang)}
          </p>
        ) : null}
      </section>

      <section className="memo-panel memo-side-panel memo-source-card">
        <div className="memo-source-head">
          <span className="memo-source-icon">
            <BookOpenCheck className="h-4 w-4" />
          </span>
          <div>
            <h3>{t("من التوزيع الرسمي", "De la répartition officielle")}</h3>
            <p>
              {t(
                "عبارات الدروس منقولة كما وردت في ملف التوزيع.",
                "Les intitulés des leçons sont repris tels quels du fichier de répartition."
              )}
            </p>
          </div>
        </div>
        <div className="memo-source-stats">
          <div>
            <b>{level.stages.length}</b>
            <span>{t("مراحل", "étapes")}</span>
          </div>
          <div>
            <b>{level.stages.reduce((sum, item) => sum + item.weeks.length, 0)}</b>
            <span>{t("أسابيع", "semaines")}</span>
          </div>
          <div>
            <b>
              {level.stages.reduce(
                (sum, item) =>
                  sum +
                  item.weeks.reduce(
                    (weekSum, weekItem) =>
                      weekSum +
                      weekItem.days.filter(
                        (day) => day.kind !== "empty" && day.content.topic_ar
                      ).length,
                    0
                  ),
                0
              )}
            </b>
            <span>{t("عبارة درس", "libellés de leçons")}</span>
          </div>
        </div>
        <div className="memo-source-tags">
          <span>
            <Layers3 className="h-3.5 w-3.5" /> {level.source || t("ملف التوزيع", "Fichier de répartition")}
          </span>
          <span>
            <SpellCheck2 className="h-3.5 w-3.5" /> {t("بدون محتوى مُختلق", "Sans contenu inventé")}
          </span>
        </div>
      </section>
    </aside>
  );
}
