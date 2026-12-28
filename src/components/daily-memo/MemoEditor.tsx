"use client";

import type { ReactNode } from "react";
import { normalizeGender, type Gender } from "@/lib/gender";
import {
  ArrowDown,
  ArrowUp,
  Clock3,
  Coffee,
  Copy,
  Eraser,
  FileText,
  GripVertical,
  Layers3,
  LogOut,
  Plus,
  Signature,
  Sparkles,
  Trash2,
  UserRound,
  UsersRound,
} from "lucide-react";
import type {
  LessonSubjectOption,
  MemoLesson,
  MemoState,
  TemplateConfig,
  TemplateField,
} from "./types";
import {
  cx,
  DEFAULT_GROUP_LABELS,
  durationLabel,
  formatDuration,
  formatLongDate,
  KIND_LABELS,
  lessonBreakMinutes,
  lessonsCountLabel,
  periodLabel,
  sortedFields,
} from "./types";
import {
  durationLabelInLang,
  fieldLabelInLang,
  formatDurationInLang,
  formatLongDateInLang,
  groupLabelInLang,
  lessonCountTextInLang,
  levelLabelInLang,
  localizeMetaValue,
  periodLabelInLang,
  subjectNameInLang,
  tr,
  type MemoLanguage,
} from "@/lib/memo-language";

interface Props {
  memo: MemoState;
  template: TemplateConfig;
  levelOptions: Array<{ level: number; label: string }>;
  groupOptionsByLevel: Record<number, string[]>;
  subjectOptions: LessonSubjectOption[];
  defaultLevel: number;
  multiLevel: boolean;
  grouped: boolean;
  onChange: (patch: Partial<MemoState>) => void;
  onLessonChange: (id: string, patch: Partial<MemoLesson>) => void;
  onAddLesson: () => void;
  onRemoveLesson: (id: string) => void;
  onDuplicateLesson: (id: string) => void;
  onMoveLesson: (id: string, direction: -1 | 1) => void;
  onReset: () => void;
  /** لغة المذكرة: العربية (RTL) أو الفرنسية (LTR) */
  lang?: MemoLanguage;
}

/** نصوص إرشادية فرنسية للحقول التي لا تحمل placeholder_fr في القالب */
const PLACEHOLDERS_FR: Record<string, string> = {
  institution: "Nom de l'établissement",
  teacher: "Nom complet",
  academicYear: "Ex. 2026/2027",
  unit: "À remplir par l'enseignant(e)",
  section: "Ex. Classe 1",
  component: "Composante",
  session: "Séance 1",
  rj: "—",
  topic: "Titre de la leçon ou sujet de la séance",
  objectives: "À remplir par l'enseignant(e)",
  stages: "Étapes de la séance",
  notes: "Observations sur le déroulement ou le suivi",
};

const KIND_LABELS_FR: Record<string, string> = {
  lesson: "Leçon",
  "weekly-review": "Révision hebdomadaire",
  "stage-review": "Révision de l'étape",
  "stage-evaluation": "Évaluation de l'étape",
  "general-review": "Révision générale",
  empty: "Sans leçon",
};

const LEVEL_FIELD: TemplateField = {
  key: "level",
  label_ar: "المستوى",
  label_fr: "Niveau",
  order: 0,
  type: "select",
  scope: "lesson",
};

const GROUP_FIELD: TemplateField = {
  key: "group",
  label_ar: "الفوج",
  label_fr: "Groupe",
  order: 0,
  type: "select",
  scope: "lesson",
};

const SUBJECT_FIELD: TemplateField = {
  key: "subject",
  label_ar: "المادة",
  label_fr: "Matière",
  order: 0,
  type: "select",
  scope: "lesson",
};

/* حقل إضافي للمواد التي تُعرض باسمها في خانة المكون (النشاط العلمي):
   يُختار المحور هنا، ويظهر أسفل اسم المادة بخط أصغر في المذكرة. */
const AXIS_FIELD: TemplateField = {
  key: "componentAxis",
  label_ar: "المحور",
  label_fr: "Axe",
  order: 0,
  type: "select",
  scope: "lesson",
};

function Label({
  field,
  children,
  hint,
  className,
  lang = "ar",
}: {
  field?: TemplateField;
  children: ReactNode;
  hint?: string;
  className?: string;
  lang?: MemoLanguage;
}) {
  const text = !field
    ? ""
    : lang === "fr"
      ? field.label_fr || field.label_ar
      : field.label_ar;
  return (
    <label className={cx("memo-field", className)}>
      <span className="memo-field-label">
        {text}
        {field?.required ? <b>*</b> : null}
      </span>
      {children}
      {hint ? <span className="memo-field-hint">{hint}</span> : null}
    </label>
  );
}

function inputFor(
  field: TemplateField,
  value: string,
  onChange: (value: string) => void,
  className?: string,
  lang: MemoLanguage = "ar"
) {
  const placeholder =
    lang === "fr"
      ? PLACEHOLDERS_FR[field.key] ?? field.placeholder_ar ?? ""
      : field.placeholder_ar || "";
  if (field.type === "textarea") {
    return (
      <textarea
        className={cx("memo-textarea", className)}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        rows={field.key === "topic" ? 2 : 3}
      />
    );
  }
  return (
    <input
      className={cx("memo-input", className)}
      type={field.type === "time" ? "time" : field.type === "date" ? "date" : "text"}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
    />
  );
}

function LessonCard({
  lesson,
  index,
  template,
  levelOptions,
  groupOptionsByLevel,
  subjectOptions,
  defaultLevel,
  multiLevel,
  grouped,
  sessionNumber,
  onLessonChange,
  onRemove,
  onDuplicate,
  onMove,
  canMoveUp,
  canMoveDown,
  lang = "ar",
}: {
  lesson: MemoLesson;
  index: number;
  template: TemplateConfig;
  levelOptions: Array<{ level: number; label: string }>;
  groupOptionsByLevel: Record<number, string[]>;
  subjectOptions: LessonSubjectOption[];
  defaultLevel: number;
  multiLevel: boolean;
  grouped: boolean;
  sessionNumber: number;
  onLessonChange: (id: string, patch: Partial<MemoLesson>) => void;
  onRemove: (id: string) => void;
  onDuplicate: (id: string) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
  lang?: MemoLanguage;
}) {
  const t = (ar: string, fr: string) => tr(lang, ar, fr);
  const useFr = lang === "fr";
  const timeFrom = template.fields.find((field) => field.key === "timeFrom");
  const timeTo = template.fields.find((field) => field.key === "timeTo");
  const section = template.fields.find((field) => field.key === "section");
  const component = template.fields.find((field) => field.key === "component");
  const session = template.fields.find((field) => field.key === "session");
  const rj = template.fields.find((field) => field.key === "rj");
  const topic = template.fields.find((field) => field.key === "topic");
  const objectives = template.fields.find((field) => field.key === "objectives");
  const stages = template.fields.find((field) => field.key === "stages");
  const duration = useFr
    ? durationLabelInLang(lesson.timeFrom, lesson.timeTo, lang)
    : durationLabel(lesson.timeFrom, lesson.timeTo);
  const breakMinutes = lessonBreakMinutes(lesson);
  const breakActive = breakMinutes > 0;
  const currentSession = lesson.sessionNumber ?? sessionNumber;
  const update = (patch: Partial<MemoLesson>) => onLessonChange(lesson.id, patch);
  const currentSubjectCode = lesson.subjectCode ?? "";
  const currentSubject = subjectOptions.find(
    (subject) => subject.code === currentSubjectCode
  );
  const lessonLevel = lesson.levelNumber ?? defaultLevel;
  /* أفواج المستوى المختار تأتي من الاختيار العلوي، مع إبقاء أي اسم قديم
     محفوظ في المسودة حتى لا يضيع عمل الأستاذ(ة). */
  const levelGroups = groupOptionsByLevel[lessonLevel]?.length
    ? groupOptionsByLevel[lessonLevel]
    : [...DEFAULT_GROUP_LABELS];
  const currentGroup = (lesson.groupLabel ?? "").trim();
  const groupChoices =
    currentGroup && !levelGroups.includes(currentGroup)
      ? [...levelGroups, currentGroup]
      : levelGroups;
  const subjectLevel =
    currentSubject?.levels.find((item) => item.level === lessonLevel) ??
    currentSubject?.levels[0];
  /* مواد مثل النشاط العلمي: تُثبَّت خانة المكون على اسم المادة، ويُختار
     المحور في حقل مستقل ليظهر أسفله بخط أصغر في المذكرة المطبوعة. */
  const axisSubtitle = !!currentSubject?.axisSubtitle;
  /* في المواد ذات المحاور يُعرض المكون كقائمة اختيار، مع الحفاظ على أي قيمة
     مكتوبة سابقًا حتى لا يضيع عمل الأستاذ(ة) عند تغيير المادة أو المستوى.
     في مواد المحور لا نضيف اسم المادة إلى قائمة المحاور. */
  const componentChoices = currentSubject
    ? Array.from(
        new Set(
          [
            ...(subjectLevel?.componentOptions ?? []),
            axisSubtitle ? "" : lesson.component,
          ]
            .map((value) => value.trim())
            .filter(Boolean)
        )
      )
    : [];
  const hasComponentChoices =
    !!currentSubject?.structuredComponents && componentChoices.length > 0;
  const currentAxis = (lesson.componentAxis ?? "").trim();
  const axisChoices =
    axisSubtitle && currentAxis && !componentChoices.includes(currentAxis)
      ? [...componentChoices, currentAxis]
      : componentChoices;

  return (
    <article className="memo-lesson-card">
      <header className="memo-lesson-head">
        <div className="memo-lesson-handle" aria-hidden="true">
          <GripVertical className="h-4 w-4" />
          <span>{String(index + 1).padStart(2, "0")}</span>
        </div>
        <div className="memo-lesson-title">
          <h3>{`${t("الحصة", "Séance")} ${currentSession}`}</h3>
          <p>
            {useFr ? KIND_LABELS_FR[lesson.kind || "lesson"] || KIND_LABELS[lesson.kind || "lesson"] : KIND_LABELS[lesson.kind || "lesson"]}
            {lesson.sourceLessonNumber ? t(` · الدرس ${lesson.sourceLessonNumber}`, ` · Leçon ${lesson.sourceLessonNumber}`) : ""}
            {t(` · السطر ${String(index + 1).padStart(2, "0")}`, ` · Ligne ${String(index + 1).padStart(2, "0")}`)}
          </p>
        </div>
        {lesson.levelLabel ? (
          <span className="memo-lesson-level-pill">
            <Layers3 className="h-3.5 w-3.5" />
            {levelLabelInLang(lesson.levelNumber ?? defaultLevel, lesson.levelLabel, lang)}
            {lesson.groupLabel ? <b>{groupLabelInLang(lesson.groupLabel, lang)}</b> : null}
          </span>
        ) : null}
        {currentSubject ? (
          <span className="memo-lesson-subject-pill">
            {subjectNameInLang(currentSubject.code, currentSubject.name, lang)}
          </span>
        ) : null}
        <div className="memo-lesson-actions">
          <span className="memo-period-tag">
            <Clock3 className="h-3.5 w-3.5" />
            {periodLabelInLang(template, lesson.block, lang)}
          </span>
          <button
            type="button"
            className="memo-icon-btn"
            onClick={() => onMove(lesson.id, -1)}
            disabled={!canMoveUp}
            title={t("تحريك للأعلى", "Monter")}
            aria-label={t("تحريك للأعلى", "Monter")}
          >
            <ArrowUp className="h-4 w-4" />
          </button>
          <button
            type="button"
            className="memo-icon-btn"
            onClick={() => onMove(lesson.id, 1)}
            disabled={!canMoveDown}
            title={t("تحريك للأسفل", "Descendre")}
            aria-label={t("تحريك للأسفل", "Descendre")}
          >
            <ArrowDown className="h-4 w-4" />
          </button>
          <button
            type="button"
            className="memo-icon-btn"
            onClick={() => onDuplicate(lesson.id)}
            title={t("نسخ الحصة", "Dupliquer la séance")}
            aria-label={t("نسخ الحصة", "Dupliquer la séance")}
          >
            <Copy className="h-4 w-4" />
          </button>
          <button
            type="button"
            className="memo-icon-btn is-danger"
            onClick={() => onRemove(lesson.id)}
            title={t("حذف الحصة", "Supprimer la séance")}
            aria-label={t("حذف الحصة", "Supprimer la séance")}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="memo-lesson-grid">
        <Label field={timeFrom} lang={lang}>
          {inputFor(timeFrom!, lesson.timeFrom, (value) => update({ timeFrom: value }), undefined, lang)}
        </Label>
        <Label field={timeTo} lang={lang}>
          {inputFor(timeTo!, lesson.timeTo, (value) => update({ timeTo: value }), undefined, lang)}
        </Label>
        <div className="memo-duration-box">
          <span>
            <Clock3 className="h-3.5 w-3.5" /> {fieldLabelInLang(template, "duration", lang, "المدة", "Durée")}
          </span>
          <strong>{duration}</strong>
        </div>
        {multiLevel ? (
          <Label
            field={LEVEL_FIELD}
            lang={lang}
            className="memo-field-level"
            hint={t("يحدّد المستوى الذي تتبعه هذه الحصة.", "Détermine le niveau de cette séance.")}
          >
            <select
              className="memo-input"
              value={lesson.levelNumber ?? defaultLevel}
              onChange={(event) => {
                const nextLevel = Number(event.target.value);
                const option = levelOptions.find(
                  (item) => item.level === nextLevel
                );
                const nextGroups = groupOptionsByLevel[nextLevel] ?? [];
                update({
                  levelNumber: option ? option.level : undefined,
                  levelLabel: option?.label,
                  /* الفوج يتبع المستوى: إذا لم يكن الفوج الحالي ضمن أفواج
                     المستوى الجديد يُختار أول فوج متاح تلقائيًا. */
                  groupLabel: nextGroups.includes(currentGroup)
                    ? currentGroup
                    : nextGroups[0],
                });
              }}
            >
              {levelOptions.map((item) => (
                <option key={item.level} value={item.level}>
                  {levelLabelInLang(item.level, item.label, lang)}
                </option>
              ))}
            </select>
          </Label>
        ) : null}
        {grouped ? (
          <Label
            field={GROUP_FIELD}
            lang={lang}
            hint={t(
              "اختر الفوج من الأفواج المحدّدة لهذا المستوى في الأعلى.",
              "Choisissez le groupe parmi ceux définis pour ce niveau ci-dessus."
            )}
          >
            <select
              className="memo-input"
              value={currentGroup}
              onChange={(event) => update({ groupLabel: event.target.value })}
            >
              {!currentGroup ? (
                <option value="">{t("— اختر الفوج —", "— Choisir le groupe —")}</option>
              ) : null}
              {groupChoices.map((label) => (
                <option key={label} value={label}>
                  {groupLabelInLang(label, lang)}
                </option>
              ))}
            </select>
          </Label>
        ) : null}
        <Label
          field={SUBJECT_FIELD}
          lang={lang}
          className="memo-field-subject"
          hint={
            currentSubject
              ? t(
                  "مادة هذه الحصة وحدها، ويمكن أن تختلف عن بقية الحصص.",
                  "Matière propre à cette séance ; elle peut différer des autres séances."
                )
              : t(
                  "اختر مادة هذه الحصة لتفعيل حقل المكون.",
                  "Choisissez la matière de cette séance pour activer le champ Composante."
                )
          }
        >
          <select
            className="memo-input"
            value={currentSubjectCode}
            onChange={(event) => {
              const nextCode = event.target.value;
              if (!nextCode) {
                update({ subjectCode: undefined, component: "", topic: "" });
                return;
              }
              update({ subjectCode: nextCode });
            }}
          >
            <option value="">{t("— اختر المادة —", "— Choisir la matière —")}</option>
            {subjectOptions.map((subject) => (
              <option key={subject.code} value={subject.code}>
                {subjectNameInLang(subject.code, subject.name, lang)}
              </option>
            ))}
          </select>
        </Label>
        <Label
          field={component}
          lang={lang}
          className={cx(
            "memo-field-component",
            axisSubtitle && "memo-field-component-fixed"
          )}
          hint={
            !currentSubject
              ? t("يتفعّل بعد اختيار المادة.", "S'active après le choix de la matière.")
              : axisSubtitle
                ? t(
                    "يظهر اسم المادة في خانة المكون، والمحور أسفله بخط أصغر.",
                    "Le nom de la matière apparaît dans la colonne Composante, avec l'axe en dessous en plus petit."
                  )
                : hasComponentChoices
                  ? t("اختر المكون من محاور المادة.", "Choisissez la composante parmi les axes de la matière.")
                  : t("حقل حر: اكتب المكون كما تريده.", "Champ libre : écrivez la composante souhaitée.")
          }
        >
          {!currentSubject ? (
            <input
              className="memo-input"
              value=""
              disabled
              placeholder={t("اختر المادة أولًا", "Choisir d'abord la matière")}
            />
          ) : axisSubtitle ? (
            <input
              className="memo-input memo-component-fixed"
              value={useFr
                ? localizeMetaValue(lesson.component || currentSubject.name, lang)
                : lesson.component || currentSubject.name}
              readOnly
              tabIndex={-1}
              aria-label={t("المكون", "Composante")}
            />
          ) : hasComponentChoices ? (
            <select
              className="memo-input"
              value={lesson.component}
              onChange={(event) => update({ component: event.target.value })}
            >
              <option value="">{t("— اختر المكون —", "— Choisir la composante —")}</option>
              {componentChoices.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          ) : (
            inputFor(component!, lesson.component, (value) =>
              update({ component: value })
            , undefined, lang)
          )}
        </Label>
        {axisSubtitle ? (
          <Label
            field={AXIS_FIELD}
            lang={lang}
            className="memo-field-component memo-field-axis"
            hint={t("يُرافق اسم المادة داخل خانة المكون.", "Accompagne le nom de la matière dans la colonne Composante.")}
          >
            <select
              className="memo-input"
              value={currentAxis}
              onChange={(event) =>
                update({ componentAxis: event.target.value })
              }
            >
              <option value="">{t("— اختر المحور —", "— Choisir l'axe —")}</option>
              {axisChoices.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </Label>
        ) : null}
        <Label
          field={section}
          lang={lang}
          className="memo-field-section"
          hint={
            grouped
              ? t("تظهر أسفل المستوى والفوج في الجدول.", "Apparaît sous le niveau et le groupe dans le tableau.")
              : t("تظهر مباشرة في خانة القسم بالجدول.", "Apparaît directement dans la colonne Classe du tableau.")
          }
        >
          {inputFor(section!, lesson.section, (value) => update({ section: value }), undefined, lang)}
        </Label>
        <Label field={session} className="memo-field-session" lang={lang}>
          {inputFor(
            session!,
            useFr ? localizeMetaValue(lesson.session, lang) : lesson.session,
            (value) => update({ session: value }),
            undefined,
            lang
          )}
        </Label>
        <Label field={rj} className="memo-field-rj" lang={lang}>
          {inputFor(rj!, lesson.rj, (value) => update({ rj: value }), undefined, lang)}
        </Label>
        <Label field={topic} className="memo-field-topic" lang={lang}>
          {inputFor(topic!, lesson.topic, (value) => update({ topic: value }), undefined, lang)}
        </Label>
        <Label field={objectives} className="memo-field-objectives" lang={lang}>
          {inputFor(objectives!, lesson.objectives, (value) =>
            update({ objectives: value })
          , undefined, lang)}
        </Label>
        <Label field={stages} className="memo-field-stages" lang={lang}>
          {inputFor(stages!, lesson.stages, (value) => update({ stages: value }), undefined, lang)}
        </Label>
      </div>

      <div className={cx("memo-break-box", breakActive && "is-active")}>
        <div className="memo-break-head">
          <span className="memo-break-label">
            <Coffee className="h-3.5 w-3.5" />
            {t("استراحة بين الحصص", "Pause entre les séances")}
          </span>
          {breakActive ? (
            <span className="memo-break-summary">
              {useFr
                ? `${formatDurationInLang(breakMinutes, lang)} ${t("بعد هذه الحصة", "après cette séance")}`
                : `${formatDuration(breakMinutes)} بعد هذه الحصة`}
            </span>
          ) : (
            <button
              type="button"
              className="memo-break-add"
              onClick={() => update({ breakMinutes: 15 })}
            >
              <Plus className="h-3.5 w-3.5" />
              {t("إضافة استراحة", "Ajouter une pause")}
            </button>
          )}
        </div>
        {breakActive ? (
          <div className="memo-break-body">
            <label className="memo-break-duration">
              <span>{t("المدة بالدقائق", "Durée en minutes")}</span>
              <input
                type="number"
                min={1}
                max={180}
                step={1}
                value={breakMinutes}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  update({
                    breakMinutes: Number.isFinite(value)
                      ? Math.min(180, Math.max(1, Math.round(value)))
                      : 1,
                  });
                }}
              />
            </label>
            <div className="memo-break-presets" role="group" aria-label={t("مدد جاهزة للاستراحة", "Durées prédéfinies")}>
              {[10, 15, 20, 30].map((value) => (
                <button
                  key={value}
                  type="button"
                  className={cx("memo-break-preset", breakMinutes === value && "is-active")}
                  onClick={() => update({ breakMinutes: value })}
                >
                  {value} {useFr ? "min" : "د"}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="memo-break-remove"
              onClick={() => update({ breakMinutes: 0 })}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t("إزالة", "Supprimer")}
            </button>
          </div>
        ) : null}
      </div>
    </article>
  );
}

export default function MemoEditor({
  memo,
  template,
  levelOptions,
  groupOptionsByLevel,
  subjectOptions,
  defaultLevel,
  multiLevel,
  grouped,
  onChange,
  onLessonChange,
  onAddLesson,
  onRemoveLesson,
  onDuplicateLesson,
  onMoveLesson,
  onReset,
  lang = "ar",
}: Props) {
  const t = (ar: string, fr: string) => tr(lang, ar, fr);
  const useFr = lang === "fr";
  const lastLesson = memo.lessons[memo.lessons.length - 1];
  const documentFields = sortedFields(template, "document");
  const headerFields = sortedFields(template, "header");
  const notesField = sortedFields(template, "footer")[0];

  const docValue = (key: string) => {
    if (key === "institution") return memo.institution;
    if (key === "teacher") return memo.teacher;
    if (key === "academicYear") return memo.academicYear;
    if (key === "level") return memo.level;
    if (key === "subject") return memo.subject;
    return "";
  };

  const headerValue = (key: string) => {
    if (key === "date") return memo.date;
    if (key === "unit") return memo.unit;
    if (key === "week") return memo.week;
    if (key === "day") return memo.day;
    if (key === "section") return memo.section;
    return "";
  };

  return (
    <div className="memo-editor" dir={useFr ? "ltr" : "rtl"} lang={useFr ? "fr" : "ar"}>
      <section className="memo-panel">
        <div className="memo-panel-head">
          <div className="memo-panel-title">
            <span className="memo-panel-icon">
              <FileText className="h-4 w-4" />
            </span>
            <div>
              <h2>{t("بطاقة اليوم", "Fiche du jour")}</h2>
              <p>
                {t(
                  "المعطيات التي تظهر في ترويسة الوثيقة المطبوعة.",
                  "Informations affichées dans l'en-tête du document imprimé."
                )}
              </p>
            </div>
          </div>
          <div className="memo-context-pills">
            <span>{memo.subject}</span>
            <span>{memo.level}</span>
            <span>{memo.stage}</span>
            <span>{periodLabelInLang(template, memo.period, lang)}</span>
            {memo.sessionNumber ? (
              <span>{t(`الحصة ${memo.sessionNumber}`, `Séance ${memo.sessionNumber}`)}</span>
            ) : null}
          </div>
        </div>

        <div className="memo-form-grid">
          {documentFields
            .filter((field) => field.key !== "level" && field.key !== "subject")
            .map((field) => (
              <Label
                key={field.key}
                field={field}
                lang={lang}
                className={
                  field.key === "institution" || field.key === "teacher"
                    ? "memo-col-4"
                    : "memo-col-2"
                }
              >
                {inputFor(
                  field,
                  docValue(field.key),
                  (value) => onChange({ [field.key]: value } as Partial<MemoState>),
                  undefined,
                  lang
                )}
              </Label>
            ))}

          {/* المرحلة: حقل قابل للتحرير في ترويسة المذكرة */}
          <Label
            field={{
              key: "stage",
              label_ar: "المرحلة",
              label_fr: "Étape",
              order: 0,
              type: "text",
              scope: "header",
            }}
            lang={lang}
            className="memo-col-2"
          >
            <input
              className="memo-input"
              type="text"
              value={memo.stage}
              onChange={(event) => onChange({ stage: event.target.value })}
            />
          </Label>

          {headerFields
            .filter((field) => field.key !== "unit" && field.key !== "section")
            .map((field) => (
              <Label
                key={field.key}
                field={field}
                lang={lang}
                className="memo-col-2"
                hint={
                  field.key === "date"
                    ? useFr
                      ? formatLongDateInLang(memo.date, lang)
                      : formatLongDate(memo.date)
                    : undefined
                }
              >
                {inputFor(
                  field,
                  headerValue(field.key),
                  (value) => onChange({ [field.key]: value } as Partial<MemoState>),
                  undefined,
                  lang
                )}
              </Label>
            ))}
        </div>

        <div className="memo-source-line">
          <Sparkles className="h-3.5 w-3.5" />
          <span>
            {t(
              "موضوع الحصة يُستخرج تلقائيًا من توزيع الأسبوع حسب الحصة والمادة المختارة. اختر مادة كل حصة داخل بطاقتها، ثم عدّل المكون والموضوع عند الحاجة؛ واليوم الفعلي يظهر في الترويسة فقط.",
              "Le sujet de la séance est extrait automatiquement de la répartition hebdomadaire selon la séance et la matière choisies. Choisissez la matière de chaque séance dans sa carte, puis modifiez la composante et le sujet si nécessaire ; le jour effectif n'apparaît que dans l'en-tête."
            )}
          </span>
        </div>
      </section>

      <section className="memo-panel">
        <div className="memo-panel-head">
          <div className="memo-panel-title">
            <span className="memo-panel-icon">
              <Layers3 className="h-4 w-4" />
            </span>
            <div>
              <h2>
                {multiLevel
                  ? t("حصص المذكرة المشتركة", "Séances de la fiche commune")
                  : grouped
                    ? t("حصص الأفواج", "Séances par groupe")
                    : t("حصص المذكرة", "Séances de la fiche")}
              </h2>
              <p>
                {memo.lessons.length
                  ? multiLevel
                    ? t(
                        `${lessonsCountLabel(memo.lessons.length)} — ${memo.level}. حصة لكل فوج مختار، ويمكن تعديل كل حصة ومادتها واستراحتها.`,
                        `${lessonCountTextInLang(memo.lessons.length, lang)} — ${memo.level}. Une séance par groupe choisi ; chaque séance, sa matière et sa pause sont modifiables.`
                      )
                    : grouped
                      ? t(
                          `${lessonsCountLabel(memo.lessons.length)} — ${memo.level}. حصة مستقلة لكل فوج مختار، مع إمكانية تعديل المادة والاستراحة.`,
                          `${lessonCountTextInLang(memo.lessons.length, lang)} — ${memo.level}. Une séance indépendante par groupe choisi, avec matière et pause modifiables.`
                        )
                      : t(
                          `${lessonsCountLabel(memo.lessons.length)} — ${periodLabel(template, memo.period)}${memo.sessionNumber ? ` · الحصة ${memo.sessionNumber}` : ""}. لكل حصة مدتها ومادتها ومكونها وقسمها، مع استراحة قابلة للتعديل بين الحصص.`,
                          `${lessonCountTextInLang(memo.lessons.length, lang)} — ${periodLabelInLang(template, memo.period, lang)}${memo.sessionNumber ? ` · Séance ${memo.sessionNumber}` : ""}. Chaque séance a sa durée, sa matière, sa composante et sa classe, avec une pause modifiable entre les séances.`
                        )
                  : t(
                      `لا توجد حصص بعد. أضف حصة فارغة أو اختر حصة جاهزة من خريطة الأسبوع — ${periodLabel(template, memo.period)}.`,
                      `Aucune séance pour le moment. Ajoutez une séance vide ou choisissez-en une dans la carte hebdomadaire — ${periodLabelInLang(template, memo.period, lang)}.`
                    )}
              </p>
            </div>
          </div>
          <button type="button" className="memo-btn memo-btn-soft" onClick={onAddLesson}>
            <Plus className="h-4 w-4" />
            {t("إضافة حصة", "Ajouter une séance")}
          </button>
        </div>

        {grouped ? (
          <div className="memo-combined-note">
            <span className="memo-combined-icon">
              <UsersRound className="h-4 w-4" />
            </span>
            <div>
              <b>
                {multiLevel
                  ? t(`مذكرة مشتركة: ${memo.level}`, `Fiche commune : ${memo.level}`)
                  : t(`مذكرة الأفواج: ${memo.level}`, `Fiche par groupes : ${memo.level}`)}
              </b>
              <span>
                {multiLevel
                  ? t(
                      "توزَّع الحصص حسب الأفواج المختارة لكل مستوى، مع استراحة بعد الجولة الأولى حين توجد جولة أخرى وصف خروج في النهاية. كل سطر قابل للتعديل، وإذا كان أحد المستويات بلا درس في هذه الحصة يُعتمد المستوى الآخر.",
                      "Les séances sont réparties selon les groupes choisis pour chaque niveau, avec une pause après le premier tour s'il y a un autre tour et une ligne de sortie à la fin. Chaque ligne est modifiable ; si un niveau n'a pas de leçon pour cette séance, l'autre niveau est utilisé."
                    )
                  : t(
                      "لكل فوج مختار حصة مستقلة بنفس موضوع الحصة، مع إمكانية تعديل الاستراحة وصف الخروج. كل سطر قابل للتعديل.",
                      "Chaque groupe choisi dispose d'une séance indépendante avec le même sujet, avec pause et ligne de sortie modifiables. Chaque ligne est modifiable."
                    )}
              </span>
            </div>
          </div>
        ) : null}

        <div className="memo-lessons">
          {memo.lessons.map((lesson, index) => (
            <LessonCard
              key={lesson.id}
              lesson={lesson}
              index={index}
              template={template}
              levelOptions={levelOptions}
              groupOptionsByLevel={groupOptionsByLevel}
              subjectOptions={subjectOptions}
              defaultLevel={defaultLevel}
              multiLevel={multiLevel}
              grouped={grouped}
              sessionNumber={memo.sessionNumber ?? 1}
              onLessonChange={onLessonChange}
              onRemove={onRemoveLesson}
              onDuplicate={onDuplicateLesson}
              onMove={onMoveLesson}
              canMoveUp={index > 0}
              canMoveDown={index < memo.lessons.length - 1}
              lang={lang}
            />
          ))}
          {!memo.lessons.length ? (
            <button type="button" className="memo-empty-add" onClick={onAddLesson}>
              <Plus className="h-5 w-5" />
              <span>{t("أضف حصة فارغة لهذه المذكرة", "Ajouter une séance vide à cette fiche")}</span>
              <small>
                {t(
                  "أو اختر حصة جاهزة من خريطة الأسبوع الجانبية",
                  "ou choisissez une séance dans la carte hebdomadaire latérale"
                )}
              </small>
            </button>
          ) : null}
        </div>

        {memo.lessons.length && (grouped || memo.showDismissal) ? (
          <div className="memo-exit-box">
            <div className="memo-exit-info">
              <span className="memo-exit-label">
                <LogOut className="h-4 w-4" />
                {t("الخروج", "Sortie")}
              </span>
              <strong dir="ltr">{lastLesson?.timeTo || "—"}</strong>
              <small>
                {t(
                  "يُحسب تلقائيًا من نهاية آخر حصة بعد الاستراحة.",
                  "Calculée automatiquement depuis la fin de la dernière séance après la pause."
                )}
              </small>
            </div>
            <label className="memo-switch">
              <input
                type="checkbox"
                checked={memo.showDismissal ?? false}
                onChange={(event) =>
                  onChange({ showDismissal: event.target.checked })
                }
              />
              <span />
              {t("إظهار صف الخروج في الطباعة", "Afficher la ligne de sortie à l'impression")}
            </label>
          </div>
        ) : null}
      </section>

      <section className="memo-panel">
        <div className="memo-panel-head">
          <div className="memo-panel-title">
            <span className="memo-panel-icon">
              <Signature className="h-4 w-4" />
            </span>
            <div>
              <h2>{t("الملاحظات والتوقيعات", "Observations et signatures")}</h2>
              <p>
                {t(
                  "تظهر أسفل الوثيقة، ويمكن إخفاؤها قبل الطباعة.",
                  "Apparaissent en bas du document et peuvent être masquées avant l'impression."
                )}
              </p>
            </div>
          </div>
          <button type="button" className="memo-btn memo-btn-ghost" onClick={onReset}>
            <Eraser className="h-4 w-4" />
            {t("إعادة توليد المذكرة", "Régénérer la fiche")}
          </button>
        </div>

        <Label field={notesField} lang={lang}>
          <textarea
            className="memo-textarea"
            rows={4}
            value={memo.notes}
            onChange={(event) => onChange({ notes: event.target.value })}
            placeholder={
              useFr
                ? PLACEHOLDERS_FR.notes
                : notesField?.placeholder_ar || "ملاحظات حول سير الحصة أو المتابعة"
            }
          />
        </Label>

        <div className="memo-switches">
          <label className="memo-switch">
            <input
              type="checkbox"
              checked={memo.showNotes}
              onChange={(event) => onChange({ showNotes: event.target.checked })}
            />
            <span />
            {t("إظهار الملاحظات في الطباعة", "Afficher les observations à l'impression")}
          </label>
          <label className="memo-switch">
            <input
              type="checkbox"
              checked={memo.showSignatures}
              onChange={(event) => onChange({ showSignatures: event.target.checked })}
            />
            <span />
            {t("إظهار التوقيعات في الطباعة", "Afficher les signatures à l'impression")}
          </label>
        </div>

        {/* جنس التوقيعات — لكل دور على حدة */}
        {!useFr ? (
          <div className="mt-3">
            <span className="mb-2 block text-[11px] font-bold text-muted">
              جنس التوقيعات
            </span>
            <div className="memo-sign-grid">
              {(
                [
                  ["teacher", "الأستاذ"],
                  ["director", "المدير"],
                  ["inspector", "المفتش"],
                ] as const
              ).map(([role, label]) => (
                <label key={role} className="block">
                  <span className="mb-1 block text-[11px] font-bold text-muted">
                    {label}
                  </span>
                  <select
                    className="memo-input"
                    value={normalizeGender(memo.genders?.[role])}
                    onChange={(event) =>
                      onChange({
                        genders: {
                          ...(memo.genders ?? {}),
                          [role]: event.target.value as Gender,
                        },
                      })
                    }
                  >
                    <option value="neutral">محايد «(ة)»</option>
                    <option value="male">مذكر</option>
                    <option value="female">مؤنث</option>
                  </select>
                </label>
              ))}
            </div>
          </div>
        ) : null}

        <div className="memo-sign-grid">
          <Label
            lang={lang}
            field={{
              key: "director",
              label_ar: "المدير(ة)",
              label_fr: "Directeur(trice)",
              order: 1,
              type: "text",
              scope: "footer",
            }}
          >
            <div className="memo-with-icon">
              <UserRound className="h-4 w-4" />
              <input
                className="memo-input"
                value={memo.director}
                onChange={(event) => onChange({ director: event.target.value })}
                placeholder={t("اسم المدير(ة)", "Nom du directeur / de la directrice")}
              />
            </div>
          </Label>
          <Label
            lang={lang}
            field={{
              key: "inspector",
              label_ar: "المفتش(ة)",
              label_fr: "Inspecteur(trice)",
              order: 2,
              type: "text",
              scope: "footer",
            }}
          >
            <div className="memo-with-icon">
              <UserRound className="h-4 w-4" />
              <input
                className="memo-input"
                value={memo.inspector}
                onChange={(event) => onChange({ inspector: event.target.value })}
                placeholder={t("اسم المفتش(ة)", "Nom de l'inspecteur / de l'inspectrice")}
              />
            </div>
          </Label>
        </div>
      </section>
    </div>
  );
}
