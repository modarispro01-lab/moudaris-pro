"use client";

/* ============================================================
   شاشة مذكرة الأسبوع — الأداة الفعلية للأستاذ
   شريط أدوات لاصق + أقسام أيام ببطاقات حصص + ورقة طباعة مخفية.
   لا يكتب في التخزين إلا عبر useWeekMemo (مساحة العمل).
   ============================================================ */

import { useEffect, useMemo, useState } from "react";
import type { Catalog } from "@/components/daily-memo/types";
import { useWeekMemo } from "./useWeekMemo";
import WeekLessonCard from "./WeekLessonCard";
import WeekPrintSheet from "./WeekPrintSheet";
import HolidayPanel from "./HolidayPanel";
import RaidaPrintPortal from "./RaidaPrintPortal";
import type { RaidaPrintPage } from "./RaidaPrintPortal";
import { collectRaidaMapsFromWeeks } from "@/lib/raida-mind-maps";
import type { WeekDoc } from "@/components/workspace/types";
import { createPortal } from "react-dom";

/** ترتيب أيام العمل — لاشتقاق الرقم الترتيبي لليوم الدراسي */
const DAY_ORDER = ["mon", "tue", "wed", "thu", "fri", "sat"];
const ORDINALS = [
  "اليوم الأول", "اليوم الثاني", "اليوم الثالث",
  "اليوم الرابع", "اليوم الخامس", "اليوم السادس",
];

/** تحويل ISO إلى dd/mm/yyyy للعرض */
function toDisplayDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

export default function WeekMemoApp({ catalog }: { catalog: Catalog }) {
  const wm = useWeekMemo(catalog);
  const [warningsOpen, setWarningsOpen] = useState(false);
  const [regenAsk, setRegenAsk] = useState(false);
  const [regenMsg, setRegenMsg] = useState<string | null>(null);

  /* طباعة المرحلة كاملة: الأسابيع المعروضة للطباعة (null = الأسبوع الحالي) */
  const [printWeeks, setPrintWeeks] = useState<WeekDoc[] | null>(null);

  /* طباعة الخرائط الذهنية الرسمية لحصص الأسبوع (صفحة أفقية لكل خريطة) */
  const [raidaPrintPages, setRaidaPrintPages] = useState<RaidaPrintPage[] | null>(null);

  /* بوابة الطباعة: تُصيَّر الورقة داخل body مباشرة — القاعدة العامة تُخفي كل body > * */
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  /* إعادة التوليد مع إبقاء التعديلات اليدوية وإظهار نتيجة العملية */
  const runRegenerate = () => {
    const res = wm.regenerate();
    setRegenAsk(false);
    setRegenMsg(
      res.preserved > 0
        ? `تمت إعادة التوليد مع الحفاظ على ${res.preserved} حصة معدّلة يدوياً.`
        : "تمت إعادة التوليد من التوزيع الرسمي."
    );
  };

  /* إخفاء رسالة إعادة التوليد تلقائياً بعد خمس ثوانٍ */
  useEffect(() => {
    if (!regenMsg) return;
    const timer = window.setTimeout(() => setRegenMsg(null), 5000);
    return () => window.clearTimeout(timer);
  }, [regenMsg]);

  /* اسم المادة لكل معرّف — مشتق من استعمال الزمن */
  const subjectNames = useMemo(() => {
    const map: Record<string, string> = {};
    if (wm.timetable) {
      for (const s of wm.timetable.subjects) map[s.id] = s.name;
    }
    return map;
  }, [wm.timetable]);

  /* أكواد المواد التي تُعرض باسمها + محورها (النشاط العلمي مثلًا) */
  const axisSubjectCodes = useMemo(
    () => catalog.config.componentAxisSubjects ?? [],
    [catalog]
  );

  /* طباعة المرحلة كاملة: تُبنى الأسابيع ثم تُطبع بعد رسمها */
  const printStage = () => {
    const res = wm.stageWeeks();
    if (!res || res.weeks.length === 0) {
      window.alert("لا توجد أسابيع للطباعة — تأكد من «بداية المرحلة».");
      return;
    }
    if (res.generated > 0) {
      const ok = window.confirm(
        `${res.generated} أسابيع غير محفوظة ستُطبع من التوزيع بدون حفظ. متابعة؟`
      );
      if (!ok) return;
    }
    setPrintWeeks(res.weeks);
  };

  /* طباعة كل الخرائط الذهنية المتوفرة لحصص الأسبوع المعروض */
  const printWeekMindMaps = () => {
    if (!wm.week) {
      window.alert("لا توجد مذكرة محفوظة لهذا الأسبوع.");
      return;
    }
    const maps = collectRaidaMapsFromWeeks([wm.week], {
      stageIndex: wm.stageIndex,
      subjectNames,
    });
    if (maps.length === 0) {
      window.alert("لا توجد خرائط ذهنية متاحة لحصص هذا الأسبوع.");
      return;
    }
    setRaidaPrintPages(
      maps.map((map) => ({ key: map.src, src: map.src, alt: map.alt }))
    );
  };

  /* طباعة كل الخرائط الذهنية المتوفرة لحصص المرحلة كاملة (تُبنى الأسابيع في الذاكرة) */
  const printStageMindMaps = () => {
    const res = wm.stageWeeks();
    if (!res || res.weeks.length === 0) {
      window.alert("لا توجد أسابيع للمرحلة — تأكد من «بداية المرحلة».");
      return;
    }
    const maps = collectRaidaMapsFromWeeks(res.weeks, {
      stageIndex: wm.stageIndex,
      subjectNames,
    });
    if (maps.length === 0) {
      window.alert("لا توجد خرائط ذهنية متاحة لحصص هذه المرحلة.");
      return;
    }
    if (res.generated > 0) {
      const ok = window.confirm(
        `${res.generated} أسابيع غير محفوظة ستُطبع خرائطها من التوزيع بدون حفظ. متابعة؟`
      );
      if (!ok) return;
    }
    setRaidaPrintPages(
      maps.map((map) => ({ key: map.src, src: map.src, alt: map.alt }))
    );
  };

  /* بعد رسم الأسابيع نفتح نافذة الطباعة، ثم نرجع لطباعة الأسبوع */
  useEffect(() => {
    if (!printWeeks) return;
    const done = () => setPrintWeeks(null);
    window.addEventListener("afterprint", done);
    const timer = window.setTimeout(() => window.print(), 200);
    return () => {
      window.removeEventListener("afterprint", done);
      window.clearTimeout(timer);
    };
  }, [printWeeks]);

  /* التنقل ±7 أيام على تاريخ الاثنين */
  const prevWeek = () => wm.shiftWeek(-7);
  const nextWeek = () => wm.shiftWeek(7);

  /* حالة اليوم: دراسي / عطلة / غياب — بدل window.prompt */
  const markSchool = (date: string) => wm.setDaySkip(date, undefined);
  const markHoliday = (date: string) =>
    wm.setDaySkip(date, { kind: "manual-skip", label: "عطلة" });
  const markAbsence = (date: string) =>
    wm.setDaySkip(date, { kind: "teacher-absence", label: "غياب الأستاذ" });

  /* هل العطلة الحالية تختلف عن المذكرة المعروضة؟ (المذكرة المحفوظة مجمّدة) */
  const staleHolidays = useMemo(() => {
    if (!wm.week) return false;
    return wm.week.days.some((day) => {
      const want = wm.nonSchoolDays[day.date];
      /* لا تُعتبر «قديمة» إلا تخطيات المولّد (عطل حقيقية) — لا التخطي اليدوي اليومي */
      const isCalendarSkip =
        day.skip?.kind === "official-holiday" ||
        day.skip?.kind === "religious-holiday" ||
        day.skip?.kind === "school-vacation";
      if (want) return !day.skip || day.skip.kind !== want.kind;
      return Boolean(day.skip && isCalendarSkip);
    });
  }, [wm.week, wm.nonSchoolDays]);

  return (
    <div className="wm-app">
      {/* ===== شريط الأدوات اللاصق ===== */}
      <div className="wm-toolbar">
        <button type="button" onClick={prevWeek}>← الأسبوع السابق</button>
        <input
          type="date"
          value={wm.weekStart}
          onChange={(e) => wm.setWeekStart(e.target.value)}
        />
        <button type="button" onClick={nextWeek}>الأسبوع التالي →</button>

        <select
          value={wm.stageIndex}
          onChange={(e) => wm.setStageIndex(Number(e.target.value))}
          aria-label="ترتيب المرحلة"
        >
          {[0, 1, 2, 3, 4].map((i) => (
            <option key={i} value={i}>المرحلة {i + 2}</option>
          ))}
        </select>
        <label title="يمكن اختيار أي يوم كبداية للمرحلة (مثلاً الخميس 17 دجنبر) وليس الاثنين فقط">
          بداية المرحلة{" "}
          <input
            type="date"
            value={wm.stageStart}
            onChange={(e) => wm.setStageStart(e.target.value)}
            aria-label="بداية المرحلة"
          />
        </label>

        {wm.week ? (
          regenAsk ? (
            <>
              <button type="button" className="wm-primary" onClick={runRegenerate}>
                تأكيد إعادة التوليد
              </button>
              <button type="button" onClick={() => setRegenAsk(false)}>إلغاء</button>
            </>
          ) : (
            <button type="button" onClick={() => setRegenAsk(true)}>أعد التوليد</button>
          )
        ) : (
          <button type="button" className="wm-primary" disabled={!wm.timetable} onClick={() => wm.generate()}>
            أنشئ مذكرة الأسبوع
          </button>
        )}

        <button type="button" onClick={() => window.print()}>طباعة الأسبوع</button>
        <button type="button" disabled={!wm.timetable} onClick={printStage}>
          طباعة المرحلة كاملة
        </button>
        <button
          type="button"
          disabled={!wm.week}
          onClick={printWeekMindMaps}
          title="طباعة الخرائط الذهنية المتوفرة لحصص هذا الأسبوع — صفحة A4 أفقية لكل خريطة"
        >
          طباعة خرائط الأسبوع
        </button>
        <button
          type="button"
          disabled={!wm.timetable}
          onClick={printStageMindMaps}
          title="طباعة كل الخرائط الذهنية المتوفرة لحصص المرحلة كاملة — صفحة A4 أفقية لكل خريطة"
        >
          طباعة خرائط المرحلة كاملة
        </button>
        <span className="wm-count">الأسابيع المحفوظة: {wm.savedWeeks}</span>
      </div>

      {/* ===== نتيجة إعادة التوليد ===== */}
      {regenMsg ? (
        <div className="wm-stale wm-ok">{regenMsg}</div>
      ) : null}

      {/* ===== لائحة العطل ===== */}
      <HolidayPanel
        calendar={wm.calendar}
        nonSchoolDays={wm.nonSchoolDays}
        weekStart={wm.weekStart}
        onAdd={wm.addHoliday}
        onRemove={wm.removeHoliday}
      />

      {/* ===== تنبيه: المذكرة المحفوظة لا تعكس تاريخ بداية المرحلة الحالي ===== */}
      {wm.stageStartStale ? (
        <div className="wm-stale">
          <span>تاريخ بداية المرحلة تغيّر — المذكرة المعروضة لم تُحدَّث بعد.</span>
          <button type="button" onClick={runRegenerate}>أعد التوليد لتطبيق التاريخ</button>
        </div>
      ) : null}

      {/* ===== تنبيه: المذكرة المحفوظة لا تعكس العطل الحالية ===== */}
      {staleHolidays ? (
        <div className="wm-stale">
          <span>العطل تغيّرت — المذكرة المعروضة لا تعكسها.</span>
          <button type="button" onClick={runRegenerate}>أعد التوليد لتطبيقها</button>
        </div>
      ) : null}

      {/* ===== شريط التحذيرات القابل للطي ===== */}
      {wm.warnings.length > 0 ? (
        <details className="wm-warnings" open={warningsOpen} onToggle={(e) => setWarningsOpen((e.target as HTMLDetailsElement).open)}>
          <summary>تحذيرات المولّد ({wm.warnings.length})</summary>
          <ul>
            {wm.warnings.map((w, i) => <li key={i}>{w}</li>)}
          </ul>
        </details>
      ) : null}

      {/* ===== المحتوى ===== */}
      {!wm.ready ? (
        <div className="wm-empty">جارٍ قراءة البيانات…</div>
      ) : !wm.timetable ? (
        <div className="wm-empty">
          لم يُعثر على استعمال زمن محفوظ.
          {" "}
          <a href="/tools/timetable-generator">افتح مولّد استعمال الزمن أولاً</a>
          {" "}ثم عد إلى هذه الصفحة.
        </div>
      ) : !wm.week ? (
        <div className="wm-empty">
          لا مذكرة محفوظة لهذا الأسبوع ({wm.weekStart ? toDisplayDate(wm.weekStart) : "—"}).
          <div style={{ marginTop: 10 }}>
            <button type="button" className="wm-primary" disabled={!wm.timetable} onClick={() => wm.generate()}>
              أنشئ مذكرة الأسبوع
            </button>
          </div>
        </div>
      ) : (
        <>
          {wm.week.days.map((day) => {
            const orderIndex = DAY_ORDER.indexOf(day.dayId);
            const ordinalIndex = (day.cycleDay ?? orderIndex + 1) - 1;
            const ordinal = ORDINALS[ordinalIndex] ?? `اليوم ${ordinalIndex + 1}`;
            const weekNo = day.weekNumber ?? wm.week?.weekNumber ?? 1;
            return (
              <section className="wm-day" key={day.date}>
                <div className="wm-day-head">
                  <h2>الأسبوع {weekNo} — {ordinal}</h2>
                  <span className="wm-date">{toDisplayDate(day.date)}</span>
                  {day.skip ? (
                    <span className="wm-day-badge">
                      {day.skip.kind === "weekend" ? "عطلة نهاية الأسبوع" : day.skip.label}
                    </span>
                  ) : null}
                  <div className="wm-day-actions">
                    <button
                      type="button"
                      className={day.skip ? "" : "wm-active"}
                      onClick={() => markSchool(day.date)}
                    >
                      دراسي
                    </button>
                    <button
                      type="button"
                      className={day.skip?.kind === "manual-skip" ? "wm-active" : ""}
                      onClick={() => markHoliday(day.date)}
                    >
                      عطلة
                    </button>
                    <button
                      type="button"
                      className={day.skip?.kind === "teacher-absence" ? "wm-active" : ""}
                      onClick={() => markAbsence(day.date)}
                    >
                      غياب
                    </button>
                  </div>
                </div>

                {day.skip ? (
                  <div className="wm-day-skipped">
                    <span>يوم متخطّى: {day.skip.kind === "weekend" ? "عطلة نهاية الأسبوع" : day.skip.label}</span>
                    <button type="button" onClick={() => markSchool(day.date)}>إلغاء التخطي</button>
                  </div>
                ) : day.lessons.length === 0 ? (
                  <div className="wm-day-skipped">لا حصص في هذا اليوم.</div>
                ) : (
                  day.lessons.map((lesson) => (
                    <WeekLessonCard
                      key={lesson.id}
                      lesson={lesson}
                      subjectName={subjectNames[lesson.subjectId] || ""}
                      stageIndex={wm.stageIndex}
                      weekNumber={lesson.contentWeek ?? weekNo}
                      onChange={(patch) => wm.updateLesson(lesson.id, patch)}
                    />
                  ))
                )}
              </section>
            );
          })}
        </>
      )}

      {/* ===== ورقة الطباعة — تُنقل إلى body لأن القاعدة العامة تُخفي كل body > * ===== */}
      {mounted && (printWeeks || wm.week)
        ? createPortal(
            <WeekPrintSheet
              weeks={printWeeks ?? (wm.week ? [wm.week] : [])}
              includeMindMaps={!printWeeks}
              profile={wm.profile}
              stageIndex={wm.stageIndex}
              subjectNames={subjectNames}
              axisSubjectCodes={axisSubjectCodes}
              template={catalog.template}
              mindMaps={wm.mindMaps}
              calendar={wm.calendar}
            />,
            document.body,
          )
        : null}

      {/* ===== طباعة الخرائط الذهنية الرسمية (A4 أفقية) ===== */}
      <RaidaPrintPortal
        pages={raidaPrintPages}
        onDone={() => setRaidaPrintPages(null)}
      />
    </div>
  );
}
