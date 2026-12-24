"use client";

/* ============================================================
   بطاقة حصة قابلة للتحرير — حفظ فوري عبر onChange
   بلا زر حفظ، وبلا زر تخطٍ (التخطي على مستوى اليوم).
   ============================================================ */

import { useState } from "react";
import type { LessonDoc, MindMapBranch, MindMapDoc } from "@/components/workspace/types";
import { defaultBranches, withStageBranches } from "@/lib/mind-map";
import { findRaidaMindMap } from "@/lib/raida-mind-maps";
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
  /** خريطة الحصة المحفوظة (مستقلة عن الأسبوع) */
  mindMap?: MindMapDoc;
  /** حفظ فروع الخريطة فوراً */
  onMindMapChange: (branches: MindMapBranch[]) => void;
}

/** حقل نصي مضبوط موحّد */
function Field({
  label,
  value,
  onChange,
  textarea,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  textarea?: boolean;
}) {
  return (
    <div className="wm-field">
      <label>{label}</label>
      {textarea ? (
        <textarea value={value} rows={2} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input type="text" value={value} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}

export default function WeekLessonCard({
  lesson,
  subjectName,
  stageIndex,
  weekNumber,
  onChange,
  mindMap,
  onMindMapChange,
}: WeekLessonCardProps) {
  /* الفروع: المحفوظة إن وُجدت، وإلا مشتقة من حقول الحصة */
  /* الخريطة المحفوظة تبقى كما هي، ونضيف لها فروع المراحل إن كانت قديمة */
  const branches = mindMap?.branches?.length
    ? withStageBranches(mindMap.branches, lesson)
    : defaultBranches(lesson);

  /* الخطاطة الرسمية للمدرسة الرائدة (الرياضيات — المرحلتان الثانية والثالثة) */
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

  return (
    <article className="wm-card">
      <div className="wm-card-head">
        <span className="wm-subject">{subjectName || "مادة"}</span>
        <span className="wm-component">{lesson.component || "—"}</span>
        <span className="wm-badge">الحصة {lesson.sessionNumber}</span>
        <span className="wm-badge wm-soft">{lesson.levelLabel}</span>
        {lesson.groupLabel ? (
          <span className="wm-badge wm-soft">{lesson.groupLabel}</span>
        ) : null}
        {lesson.edited ? <span className="wm-badge wm-soft">مُعدَّلة</span> : null}
      </div>

      {lesson.breakMinutes > 0 ? (
        <div className="wm-break">استراحة بعدها: {lesson.breakMinutes} د</div>
      ) : null}

      <div className="wm-grid">
        <div className="wm-field">
          <label>من</label>
          <input
            type="text"
            value={lesson.timeFrom}
            onChange={(e) => onChange({ timeFrom: e.target.value })}
          />
        </div>
        <div className="wm-field">
          <label>إلى</label>
          <input
            type="text"
            value={lesson.timeTo}
            onChange={(e) => onChange({ timeTo: e.target.value })}
          />
        </div>
        <div className="wm-field">
          <label>الفوج</label>
          <input
            type="text"
            value={lesson.groupLabel}
            onChange={(e) => onChange({ groupLabel: e.target.value })}
          />
        </div>
        <div className="wm-field">
          <label>المحور / المكون</label>
          <input
            type="text"
            value={lesson.component}
            onChange={(e) => onChange({ component: e.target.value })}
          />
        </div>
        <div className="wm-field wm-wide">
          <label>الموضوع</label>
          <textarea
            value={lesson.topic}
            rows={2}
            onChange={(e) => onChange({ topic: e.target.value })}
          />
        </div>
        <div className="wm-field wm-wide">
          <label>الأهداف</label>
          <textarea
            value={lesson.objectives}
            rows={2}
            onChange={(e) => onChange({ objectives: e.target.value })}
          />
        </div>
        <div className="wm-field wm-wide">
          <label>المراحل</label>
          <textarea
            value={lesson.stages}
            rows={2}
            onChange={(e) => onChange({ stages: e.target.value })}
          />
        </div>
        <div className="wm-field wm-wide">
          <label>الوسائل</label>
          <textarea
            value={lesson.materials ?? ""}
            rows={2}
            onChange={(e) => onChange({ materials: e.target.value })}
          />
        </div>
        <div className="wm-field wm-wide">
          <label>ملاحظات</label>
          <textarea
            value={lesson.note ?? ""}
            rows={2}
            onChange={(e) => onChange({ note: e.target.value })}
          />
        </div>
      </div>

      {/* ===== الخريطة الذهنية الرسمية للمدرسة الرائدة (الرياضيات) ===== */}
      {raidaMap?.status === "found" ? (
        <details className="wm-raida">
          <summary>
            <span className="wm-raida-title">الخريطة الذهنية للحصة</span>
            <span className="wm-raida-meta">
              {raidaMap.levelLabel} · الحصة {raidaMap.sessionNumber} · {raidaMap.weekLabel} · {raidaMap.stageLabel}
            </span>
            <span className="wm-raida-tag">المدرسة الرائدة</span>
            <span className="wm-raida-toggle" aria-hidden="true" />
          </summary>
          <div className="wm-raida-body">
            <img
              className="wm-raida-img"
              src={raidaMap.src}
              alt={raidaMap.alt}
              loading="lazy"
              decoding="async"
            />
            <div className="wm-raida-foot">
              <span className="wm-raida-source">
                {raidaMap.alt}
              </span>
              <div className="wm-raida-actions">
                <button
                  type="button"
                  className="wm-raida-print"
                  onClick={() => setPrintMapOpen(true)}
                >
                  طباعة الخريطة
                </button>
                <a
                  className="wm-raida-link"
                  href={raidaMap.src}
                  target="_blank"
                  rel="noreferrer"
                >
                  فتح بحجم كامل
                </a>
              </div>
            </div>
          </div>
        </details>
      ) : raidaMap?.status === "missing" ? (
        <div className="wm-raida wm-raida-missing">
          <span className="wm-raida-title">الخريطة الذهنية للحصة</span>
          <span className="wm-raida-meta">
            {raidaMap.levelLabel} · الحصة {raidaMap.sessionNumber} · {raidaMap.weekLabel} · {raidaMap.stageLabel}
          </span>
          <span className="wm-raida-tag">المدرسة الرائدة</span>
          <span className="wm-raida-note">
            {raidaMap.reason === "notice"
              ? "هذه الحصة موثقة كتنبيه مصدر في الملف الرسمي — لا تتوفر لها خطاطة بعد."
              : "الخطاطة الذهنية لهذه الحصة غير متوفرة في الملفات الرسمية بعد."}
          </span>
        </div>
      ) : null}

      {/* ===== فروع الخريطة الذهنية القابلة للتحرير ===== */}
      <details className="wm-mm">
        <summary>فروع الخريطة الذهنية القابلة للتحرير ({branches.length} فروع)</summary>
        <div className="wm-mm-center">{lesson.topic || "بدون موضوع"}</div>
        <div className="wm-mm-grid">
          {branches.map((b) => (
            <div className="wm-mm-node" key={b.id}>
              <span className="wm-mm-label">{b.label}</span>
              <textarea
                value={b.text}
                rows={3}
                onChange={(e) =>
                  onMindMapChange(
                    branches.map((x) =>
                      x.id === b.id ? { ...x, text: e.target.value } : x
                    )
                  )
                }
              />
            </div>
          ))}
        </div>
      </details>

      {/* ===== طباعة خريطة هذه الحصة (A4 أفقية) ===== */}
      <RaidaPrintPortal
        pages={
          printMapOpen && raidaMap?.status === "found"
            ? [{ key: raidaMap.src, src: raidaMap.src, alt: raidaMap.alt }]
            : null
        }
        onDone={() => setPrintMapOpen(false)}
      />
    </article>
  );
}
