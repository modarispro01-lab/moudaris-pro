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
import { useMemoLanguage } from "@/components/daily-memo/useMemoLanguage";
import {
  localizeMetaValue,
  tr,
  type MemoLanguage,
} from "@/lib/memo-language";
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
  const { lang, setLang } = useMemoLanguage();
  const isFr = lang === "fr";
  const t = (ar: string, fr: string) => tr(lang, ar, fr);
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
        ? t(
            `تمت إعادة التوليد مع الحفاظ على ${res.preserved} حصة معدّلة يدوياً.`,
            `Régénération effectuée en conservant ${res.preserved} séance(s) modifiée(s) manuellement.`
          )
        : t("تمت إعادة التوليد من التوزيع الرسمي.", "Régénéré depuis la répartition officielle.")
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
      window.alert(
        t(
          "لا توجد أسابيع للطباعة — تأكد من «بداية المرحلة».",
          "Aucune semaine à imprimer — vérifiez le « début de l'étape »."
        )
      );
      return;
    }
    if (res.generated > 0) {
      const ok = window.confirm(
        t(
          `${res.generated} أسابيع غير محفوظة ستُطبع من التوزيع بدون حفظ. متابعة؟`,
          `${res.generated} semaine(s) non enregistrée(s) seront imprimées depuis la répartition sans enregistrement. Continuer ?`
        )
      );
      if (!ok) return;
    }
    setPrintWeeks(res.weeks);
  };

  /* طباعة كل الخرائط الذهنية المتوفرة لحصص الأسبوع المعروض */
  const printWeekMindMaps = () => {
    if (!wm.week) {
      window.alert(t("لا توجد مذكرة محفوظة لهذا الأسبوع.", "Aucune fiche enregistrée pour cette semaine."));
      return;
    }
    const maps = collectRaidaMapsFromWeeks([wm.week], {
      stageIndex: wm.stageIndex,
      subjectNames,
    });
    if (maps.length === 0) {
      window.alert(
        t(
          "لا توجد خرائط ذهنية متاحة لحصص هذا الأسبوع.",
          "Aucune carte mentale disponible pour les séances de cette semaine."
        )
      );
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
      window.alert(
        t(
          "لا توجد أسابيع للمرحلة — تأكد من «بداية المرحلة».",
          "Aucune semaine pour l'étape — vérifiez le « début de l'étape »."
        )
      );
      return;
    }
    const maps = collectRaidaMapsFromWeeks(res.weeks, {
      stageIndex: wm.stageIndex,
      subjectNames,
    });
    if (maps.length === 0) {
      window.alert(
        t(
          "لا توجد خرائط ذهنية متاحة لحصص هذه المرحلة.",
          "Aucune carte mentale disponible pour les séances de cette étape."
        )
      );
      return;
    }
    if (res.generated > 0) {
      const ok = window.confirm(
        t(
          `${res.generated} أسابيع غير محفوظة ستُطبع خرائطها من التوزيع بدون حفظ. متابعة؟`,
          `${res.generated} semaine(s) non enregistrée(s) : leurs cartes seront imprimées depuis la répartition sans enregistrement. Continuer ?`
        )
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
    wm.setDaySkip(date, { kind: "manual-skip", label: t("عطلة", "Congé") });
  const markAbsence = (date: string) =>
    wm.setDaySkip(date, {
      kind: "teacher-absence",
      label: t("غياب الأستاذ", "Absence de l'enseignant"),
    });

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
    <div className={"wm-app" + (isFr ? " wm-fr" : "")} dir={isFr ? "ltr" : "rtl"} lang={isFr ? "fr" : "ar"}>
      {/* ===== شريط الأدوات اللاصق ===== */}
      <div className="wm-toolbar">
        <button type="button" onClick={prevWeek}>← {t("الأسبوع السابق", "Semaine précédente")}</button>
        <input
          type="date"
          value={wm.weekStart}
          onChange={(e) => wm.setWeekStart(e.target.value)}
        />
        <button type="button" onClick={nextWeek}>{t("الأسبوع التالي", "Semaine suivante")} →</button>

        <select
          value={wm.stageIndex}
          onChange={(e) => wm.setStageIndex(Number(e.target.value))}
          aria-label={t("ترتيب المرحلة", "Ordre de l'étape")}
        >
          {[0, 1, 2, 3, 4].map((i) => (
            <option key={i} value={i}>
              {t(`المرحلة ${i + 2}`, `Étape ${i + 2}`)}
            </option>
          ))}
        </select>
        <label title={t(
          "يمكن اختيار أي يوم كبداية للمرحلة (مثلاً الخميس 17 دجنبر) وليس الاثنين فقط",
          "Vous pouvez choisir n'importe quel jour comme début de l'étape (par ex. jeudi 17 décembre), pas seulement le lundi"
        )}>
          {t("بداية المرحلة", "Début de l'étape")}{" "}
          <input
            type="date"
            value={wm.stageStart}
            onChange={(e) => wm.setStageStart(e.target.value)}
            aria-label={t("بداية المرحلة", "Début de l'étape")}
          />
        </label>

        <select
          className="wm-lang-select"
          value={lang}
          onChange={(e) => setLang(e.target.value as MemoLanguage)}
          aria-label={t("لغة المذكرة", "Langue de la fiche")}
          title={t("لغة المذكرة", "Langue de la fiche")}
        >
          <option value="ar">العربية</option>
          <option value="fr">Français</option>
        </select>

        {wm.week ? (
          regenAsk ? (
            <>
              <button type="button" className="wm-primary" onClick={runRegenerate}>
                {t("تأكيد إعادة التوليد", "Confirmer la régénération")}
              </button>
              <button type="button" onClick={() => setRegenAsk(false)}>{t("إلغاء", "Annuler")}</button>
            </>
          ) : (
            <button type="button" onClick={() => setRegenAsk(true)}>{t("أعد التوليد", "Régénérer")}</button>
          )
        ) : (
          <button type="button" className="wm-primary" disabled={!wm.timetable} onClick={() => wm.generate()}>
            {t("أنشئ مذكرة الأسبوع", "Créer la fiche de la semaine")}
          </button>
        )}

        <button type="button" onClick={() => window.print()}>{t("طباعة الأسبوع", "Imprimer la semaine")}</button>
        <button type="button" disabled={!wm.timetable} onClick={printStage}>
          {t("طباعة المرحلة كاملة", "Imprimer l'étape complète")}
        </button>
        <button
          type="button"
          disabled={!wm.week}
          onClick={printWeekMindMaps}
          title={t(
            "طباعة الخرائط الذهنية المتوفرة لحصص هذا الأسبوع — صفحة A4 أفقية لكل خريطة",
            "Imprimer les cartes mentales disponibles pour les séances de cette semaine — une page A4 paysage par carte"
          )}
        >
          {t("طباعة خرائط الأسبوع", "Imprimer les cartes de la semaine")}
        </button>
        <button
          type="button"
          disabled={!wm.timetable}
          onClick={printStageMindMaps}
          title={t(
            "طباعة كل الخرائط الذهنية المتوفرة لحصص المرحلة كاملة — صفحة A4 أفقية لكل خريطة",
            "Imprimer toutes les cartes mentales disponibles pour les séances de l'étape complète — une page A4 paysage par carte"
          )}
        >
          {t("طباعة خرائط المرحلة كاملة", "Imprimer les cartes de l'étape complète")}
        </button>
        <span className="wm-count">{t(`الأسابيع المحفوظة: ${wm.savedWeeks}`, `Semaines enregistrées : ${wm.savedWeeks}`)}</span>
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
        lang={lang}
      />

      {/* ===== تنبيه: المذكرة المحفوظة لا تعكس تاريخ بداية المرحلة الحالي ===== */}
      {wm.stageStartStale ? (
        <div className="wm-stale">
          <span>
            {t(
              "تاريخ بداية المرحلة تغيّر — المذكرة المعروضة لم تُحدَّث بعد.",
              "La date de début de l'étape a changé — la fiche affichée n'est pas encore mise à jour."
            )}
          </span>
          <button type="button" onClick={runRegenerate}>
            {t("أعد التوليد لتطبيق التاريخ", "Régénérer pour appliquer la date")}
          </button>
        </div>
      ) : null}

      {/* ===== تنبيه: المذكرة المحفوظة لا تعكس العطل الحالية ===== */}
      {staleHolidays ? (
        <div className="wm-stale">
          <span>
            {t(
              "العطل تغيّرت — المذكرة المعروضة لا تعكسها.",
              "Les congés ont changé — la fiche affichée ne les reflète pas."
            )}
          </span>
          <button type="button" onClick={runRegenerate}>
            {t("أعد التوليد لتطبيقها", "Régénérer pour les appliquer")}
          </button>
        </div>
      ) : null}

      {/* ===== شريط التحذيرات القابل للطي ===== */}
      {wm.warnings.length > 0 ? (
        <details className="wm-warnings" open={warningsOpen} onToggle={(e) => setWarningsOpen((e.target as HTMLDetailsElement).open)}>
          <summary>
            {t(
              `تحذيرات المولّد (${wm.warnings.length})`,
              `Avertissements du générateur (${wm.warnings.length})`
            )}
          </summary>
          <ul>
            {wm.warnings.map((w, i) => <li key={i}>{w}</li>)}
          </ul>
        </details>
      ) : null}

      {/* ===== المحتوى ===== */}
      {!wm.ready ? (
        <div className="wm-empty">{t("جارٍ قراءة البيانات…", "Lecture des données…")}</div>
      ) : !wm.timetable ? (
        <div className="wm-empty">
          {t("لم يُعثر على استعمال زمن محفوظ.", "Aucun emploi du temps enregistré n'a été trouvé.")}
          {" "}
          <a href="/tools/timetable-generator">
            {t("افتح مولّد استعمال الزمن أولاً", "Ouvrez d'abord le générateur d'emploi du temps")}
          </a>
          {" "}
          {t("ثم عد إلى هذه الصفحة.", "puis revenez à cette page.")}
        </div>
      ) : !wm.week ? (
        <div className="wm-empty">
          {t(
            `لا مذكرة محفوظة لهذا الأسبوع (${wm.weekStart ? toDisplayDate(wm.weekStart) : "—"}).`,
            `Aucune fiche enregistrée pour cette semaine (${wm.weekStart ? toDisplayDate(wm.weekStart) : "—"}).`
          )}
          <div style={{ marginTop: 10 }}>
            <button type="button" className="wm-primary" disabled={!wm.timetable} onClick={() => wm.generate()}>
              {t("أنشئ مذكرة الأسبوع", "Créer la fiche de la semaine")}
            </button>
          </div>
        </div>
      ) : (
        <>
          {wm.week.days.map((day) => {
            const orderIndex = DAY_ORDER.indexOf(day.dayId);
            const ordinalIndex = (day.cycleDay ?? orderIndex + 1) - 1;
            const ordinal = isFr
              ? `Jour ${ordinalIndex + 1}`
              : ORDINALS[ordinalIndex] ?? `اليوم ${ordinalIndex + 1}`;
            const weekNo = day.weekNumber ?? wm.week?.weekNumber ?? 1;
            const skipLabel = day.skip
              ? day.skip.kind === "weekend"
                ? t("عطلة نهاية الأسبوع", "Week-end")
                : localizeMetaValue(day.skip.label, lang)
              : "";
            return (
              <section className="wm-day" key={day.date}>
                <div className="wm-day-head">
                  <h2>{t(`الأسبوع ${weekNo} — ${ordinal}`, `Semaine ${weekNo} — ${ordinal}`)}</h2>
                  <span className="wm-date">{toDisplayDate(day.date)}</span>
                  {day.skip ? (
                    <span className="wm-day-badge">{skipLabel}</span>
                  ) : null}
                  <div className="wm-day-actions">
                    <button
                      type="button"
                      className={day.skip ? "" : "wm-active"}
                      onClick={() => markSchool(day.date)}
                    >
                      {t("دراسي", "Scolaire")}
                    </button>
                    <button
                      type="button"
                      className={day.skip?.kind === "manual-skip" ? "wm-active" : ""}
                      onClick={() => markHoliday(day.date)}
                    >
                      {t("عطلة", "Congé")}
                    </button>
                    <button
                      type="button"
                      className={day.skip?.kind === "teacher-absence" ? "wm-active" : ""}
                      onClick={() => markAbsence(day.date)}
                    >
                      {t("غياب", "Absence")}
                    </button>
                  </div>
                </div>

                {day.skip ? (
                  <div className="wm-day-skipped">
                    <span>{t(`يوم متخطّى: ${skipLabel}`, `Jour ignoré : ${skipLabel}`)}</span>
                    <button type="button" onClick={() => markSchool(day.date)}>
                      {t("إلغاء التخطي", "Annuler l'ignorance")}
                    </button>
                  </div>
                ) : day.lessons.length === 0 ? (
                  <div className="wm-day-skipped">{t("لا حصص في هذا اليوم.", "Aucune séance ce jour.")}</div>
                ) : (
                  day.lessons.map((lesson) => (
                    <WeekLessonCard
                      key={lesson.id}
                      lesson={lesson}
                      subjectName={subjectNames[lesson.subjectId] || ""}
                      stageIndex={wm.stageIndex}
                      weekNumber={lesson.contentWeek ?? weekNo}
                      onChange={(patch) => wm.updateLesson(lesson.id, patch)}
                      lang={lang}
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
              lang={lang}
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
