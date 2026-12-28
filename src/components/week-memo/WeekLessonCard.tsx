"use client";

/* ============================================================
   بطاقة حصة قابلة للتحرير — حفظ فوري عبر onChange
   بلا زر حفظ، وبلا زر تخطٍ (التخطي على مستوى اليوم).
   ============================================================ */

import { useState } from "react";
import type { LessonDoc } from "@/components/workspace/types";
import { findRaidaMindMap } from "@/lib/raida-mind-maps";
import {
  levelLabelInLang,
  localizeMetaValue,
  subjectNameInLang,
  tr,
  type MemoLanguage,
} from "@/lib/memo-language";
import RaidaPrintPortal from "./RaidaPrintPortal";

export interface WeekLessonCardProps {
  lesson: LessonDoc;
  /** اسم المادة مشتقاً من استعمال الزمن (state.subjects) */
  subjectName: string;
  /** ترتيب المرحلة المعروض في المذكرة: 0 = المرحلة الثانية */
  stageIndex: number;
  /** أسبوع محتوى الحصة (1..6) — يطابق أسبوع التوزيع الرسمي */
  weekNumber: number;
  /** إرسال التعديل للأعلى — يُحفظ فوراً في مساحة العمل */
  onChange: (patch: Partial<LessonDoc>) => void;
  /** لغة المذكرة: العربية أو الفرنسية */
  lang?: MemoLanguage;
}

export default function WeekLessonCard({
  lesson,
  subjectName,
  stageIndex,
  weekNumber,
  onChange,
  lang = "ar",
}: WeekLessonCardProps) {
  const isFr = lang === "fr";
  const t = (ar: string, fr: string) => tr(lang, ar, fr);
  /* الخطاطة الرسمية للمدرسة الرائدة (المواد الأربعة — المرحلتان الثانية والثالثة) */
  const raidaMap = findRaidaMindMap({
    subjectCode: lesson.subjectCode,
    subjectName,
    stageIndex,
    levelNumber: lesson.levelNumber,
    levelLabel: lesson.levelLabel,
    weekNumber,
    sessionNumber: lesson.sessionNumber,
  });
  const [printMapOpen, setPrintMapOpen] = useState(false);

  const levelText = levelLabelInLang(lesson.levelNumber, lesson.levelLabel, lang);
  const groupText = localizeMetaValue(lesson.groupLabel || "", lang);
  const displaySubject = subjectNameInLang(lesson.subjectCode, subjectName, lang);
  const raidaTitle = isFr ? "Carte mentale de la séance" : "الخريطة الذهنية للحصة";
  const raidaMeta = isFr
    ? `${levelLabelInLang(lesson.levelNumber, raidaMap?.levelLabel, lang)} · Séance ${lesson.sessionNumber} · Semaine ${weekNumber} · Étape ${stageIndex + 2}`
    : raidaMap
      ? `${raidaMap.levelLabel} · الحصة ${raidaMap.sessionNumber} · ${raidaMap.weekLabel} · ${raidaMap.stageLabel}`
      : "";
  const raidaAlt =
    raidaMap?.status === "found"
      ? isFr
        ? `Carte mentale — ${displaySubject} — ${levelText} — Séance ${lesson.sessionNumber} — Semaine ${weekNumber} — Étape ${stageIndex + 2}`
        : raidaMap.alt
      : "";

  return (
    <article className="wm-card">
      <div className="wm-card-head">
        <span className="wm-subject">{displaySubject || t("مادة", "Matière")}</span>
        <span className="wm-component">{localizeMetaValue(lesson.component || "", lang) || "—"}</span>
        <span className="wm-badge">{t(`الحصة ${lesson.sessionNumber}`, `Séance ${lesson.sessionNumber}`)}</span>
        <span className="wm-badge wm-soft">{levelText}</span>
        {lesson.groupLabel ? (
          <span className="wm-badge wm-soft">{groupText}</span>
        ) : null}
        {lesson.edited ? <span className="wm-badge wm-soft">{t("مُعدَّلة", "modifiée")}</span> : null}
      </div>

      {lesson.breakMinutes > 0 ? (
        <div className="wm-break">
          {t(`استراحة بعدها: ${lesson.breakMinutes} د`, `Pause après : ${lesson.breakMinutes} min`)}
        </div>
      ) : null}

      <div className="wm-grid">
        <div className="wm-field">
          <label>{t("من", "De")}</label>
          <input
            type="text"
            value={lesson.timeFrom}
            onChange={(e) => onChange({ timeFrom: e.target.value })}
          />
        </div>
        <div className="wm-field">
          <label>{t("إلى", "À")}</label>
          <input
            type="text"
            value={lesson.timeTo}
            onChange={(e) => onChange({ timeTo: e.target.value })}
          />
        </div>
        <div className="wm-field">
          <label>{t("الفوج", "Groupe")}</label>
          <input
            type="text"
            value={isFr ? groupText : lesson.groupLabel}
            onChange={(e) => onChange({ groupLabel: e.target.value })}
          />
        </div>
        <div className="wm-field">
          <label>{t("المحور / المكون", "Axe / Composante")}</label>
          <input
            type="text"
            value={lesson.component}
            onChange={(e) => onChange({ component: e.target.value })}
          />
        </div>
        <div className="wm-field wm-wide">
          <label>{t("الموضوع", "Sujet")}</label>
          <textarea
            value={lesson.topic}
            rows={2}
            onChange={(e) => onChange({ topic: e.target.value })}
          />
        </div>
        <div className="wm-field wm-wide">
          <label>{t("الأهداف", "Objectifs")}</label>
          <textarea
            value={lesson.objectives}
            rows={2}
            onChange={(e) => onChange({ objectives: e.target.value })}
          />
        </div>
        <div className="wm-field wm-wide">
          <label>{t("المراحل", "Étapes")}</label>
          <textarea
            value={lesson.stages}
            rows={2}
            onChange={(e) => onChange({ stages: e.target.value })}
          />
        </div>
        <div className="wm-field wm-wide">
          <label>{t("الوسائل", "Supports")}</label>
          <textarea
            value={lesson.materials ?? ""}
            rows={2}
            onChange={(e) => onChange({ materials: e.target.value })}
          />
        </div>
        <div className="wm-field wm-wide">
          <label>{t("ملاحظات", "Notes")}</label>
          <textarea
            value={lesson.note ?? ""}
            rows={2}
            onChange={(e) => onChange({ note: e.target.value })}
          />
        </div>
      </div>

      {/* ===== الخريطة الذهنية الرسمية للمدرسة الرائدة ===== */}
      {raidaMap?.status === "found" ? (
        <details className="wm-raida">
          <summary>
            <span className="wm-raida-title">{raidaTitle}</span>
            <span className="wm-raida-meta">{raidaMeta}</span>
            <span className="wm-raida-tag">{t("المدرسة الرائدة", "École Pionnière")}</span>
            <span className="wm-raida-toggle" aria-hidden="true" />
          </summary>
          <div className="wm-raida-body">
            <img
              className="wm-raida-img"
              src={raidaMap.src}
              alt={raidaAlt}
              loading="lazy"
              decoding="async"
            />
            <div className="wm-raida-foot">
              <span className="wm-raida-source">{raidaAlt}</span>
              <div className="wm-raida-actions">
                <button
                  type="button"
                  className="wm-raida-print"
                  onClick={() => setPrintMapOpen(true)}
                >
                  {t("طباعة الخريطة", "Imprimer la carte")}
                </button>
                <a
                  className="wm-raida-link"
                  href={raidaMap.src}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t("فتح بحجم كامل", "Ouvrir en grand")}
                </a>
              </div>
            </div>
          </div>
        </details>
      ) : raidaMap?.status === "missing" ? (
        <div className="wm-raida wm-raida-missing">
          <span className="wm-raida-title">{raidaTitle}</span>
          <span className="wm-raida-meta">{raidaMeta}</span>
          <span className="wm-raida-tag">{t("المدرسة الرائدة", "École Pionnière")}</span>
          <span className="wm-raida-note">
            {raidaMap.reason === "notice"
              ? t(
                  "هذه الحصة موثقة كتنبيه مصدر في الملف الرسمي — لا تتوفر لها خطاطة بعد.",
                  "Cette séance est documentée comme une notice de source dans le fichier officiel — aucune carte n'est encore disponible."
                )
              : t(
                  "الخطاطة الذهنية لهذه الحصة غير متوفرة في الملفات الرسمية بعد.",
                  "La carte mentale de cette séance n'est pas encore disponible dans les fichiers officiels."
                )}
          </span>
        </div>
      ) : null}

      {/* ===== طباعة خريطة هذه الحصة (A4 أفقية) ===== */}
      <RaidaPrintPortal
        pages={
          printMapOpen && raidaMap?.status === "found"
            ? [{ key: raidaMap.src, src: raidaMap.src, alt: raidaAlt }]
            : null
        }
        onDone={() => setPrintMapOpen(false)}
      />
    </article>
  );
}
