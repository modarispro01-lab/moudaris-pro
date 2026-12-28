"use client";

/* ============================================================
   لوحة الرزمة الدراسية — إدارة العطل التي تُخفي أيامها من المذكرة
   كل تعديل يُحفظ فوراً في Workspace.calendar عبر useWeekMemo
   ============================================================ */

import { useMemo, useState } from "react";
import type { CalendarDay, CalendarOverrides, SkipReason } from "@/components/workspace/types";
import { FIXED_HOLIDAYS } from "@/lib/moroccan-calendar";
import {
  holidayKindLabelInLang,
  localizeMetaValue,
  tr,
  type MemoLanguage,
} from "@/lib/memo-language";

interface Props {
  calendar: CalendarOverrides;
  nonSchoolDays: Record<string, SkipReason>;
  weekStart: string;
  onAdd: (day: CalendarDay) => void;
  onRemove: (date: string) => void;
  lang?: MemoLanguage;
}

export default function HolidayPanel({ calendar, nonSchoolDays, weekStart, onAdd, onRemove, lang = "ar" }: Props) {
  const t = (ar: string, fr: string) => tr(lang, ar, fr);
  const isFr = lang === "fr";
  const [date, setDate] = useState("");
  const [label, setLabel] = useState("");
  const [kind, setKind] = useState<CalendarDay["kind"]>("official-holiday");
  const [confirmed, setConfirmed] = useState(true);

  const active = useMemo(() => Object.keys(nonSchoolDays).sort(), [nonSchoolDays]);

  const submit = () => {
    if (!date) return;
    onAdd({
      date,
      label_ar: label.trim() || holidayKindLabelInLang(kind, lang),
      kind,
      confirmed: kind === "religious-holiday" ? confirmed : true,
      source: isFr ? "manuel" : "يدوي",
    });
    setDate("");
    setLabel("");
  };

  return (
    <details className="wm-holidays">
      <summary>
        {t(
          `لائحة العطل (${calendar.added.length} مضافة · ${active.length} فعّالة في أسبوع ${weekStart})`,
          `Liste des congés (${calendar.added.length} ajoutés · ${active.length} actifs pour la semaine ${weekStart})`
        )}
      </summary>

      <div className="wm-holiday-form">
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          aria-label={t("تاريخ العطلة", "Date du congé")}
        />
        <input
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder={t("اسم العطلة (اختياري)", "Nom du congé (facultatif)")}
          aria-label={t("اسم العطلة", "Nom du congé")}
        />
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as CalendarDay["kind"])}
          aria-label={t("نوع العطلة", "Type de congé")}
        >
          {(Object.keys({
            "official-holiday": 1,
            "religious-holiday": 1,
            "school-vacation": 1,
            exam: 1,
          }) as CalendarDay["kind"][]).map((k) => (
            <option key={k} value={k}>{holidayKindLabelInLang(k, lang)}</option>
          ))}
        </select>
        {kind === "religious-holiday" ? (
          <label className="wm-confirm">
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
            {t("مؤكَّدة بالرؤية", "Confirmé par observation")}
          </label>
        ) : null}
        <button type="button" className="wm-primary" disabled={!date} onClick={submit}>
          {t("أضف عطلة", "Ajouter un congé")}
        </button>
      </div>

      {kind === "religious-holiday" && !confirmed ? (
        <p className="wm-hint">
          {t(
            "العطلة الدينية غير المؤكَّدة لا تُخفي يومها من المذكرة — أكّدها بعد إعلان الرؤية.",
            "Un congé religieux non confirmé ne masque pas sa journée dans la fiche — confirmez-le après l'annonce de l'observation."
          )}
        </p>
      ) : null}

      {calendar.added.length === 0 ? (
        <p className="wm-hint">
          {t(
            `لا عطل مضافة. العطل الرسمية الثابتة (${FIXED_HOLIDAYS.length}) تُطبَّق تلقائياً.`,
            `Aucun congé ajouté. Les congés officiels fixes (${FIXED_HOLIDAYS.length}) sont appliqués automatiquement.`
          )}
        </p>
      ) : (
        <ul className="wm-holiday-list">
          {calendar.added.map((h) => (
            <li key={h.date}>
              <span className="wm-h-date">{h.date}</span>
              <span className="wm-h-label">
                {isFr ? localizeMetaValue(h.label_ar, lang) : h.label_ar}
              </span>
              <span className="wm-h-kind">{holidayKindLabelInLang(h.kind, lang)}</span>
              {h.kind === "religious-holiday" ? (
                <span className={h.confirmed ? "wm-ok" : "wm-pending"}>
                  {h.confirmed ? t("مؤكَّدة", "Confirmé") : t("بانتظار التأكيد", "En attente")}
                </span>
              ) : null}
              {h.kind === "religious-holiday" && !h.confirmed ? (
                <button
                  type="button"
                  className="wm-confirm-btn"
                  onClick={() => onAdd({ ...h, confirmed: true })}
                >
                  {t("أكّد الرؤية", "Confirmer")}
                </button>
              ) : null}
              <button type="button" onClick={() => onRemove(h.date)}>
                {t("حذف", "Supprimer")}
              </button>
            </li>
          ))}
        </ul>
      )}

      {active.length > 0 ? (
        <div className="wm-week-holidays">
          <p className="wm-hint">
            {t(
              "عطل هذا الأسبوع — اضغط «استثنِ» لإجراء الحصص فيها:",
              "Congés de cette semaine — cliquez sur « Exclure » pour y tenir les séances :"
            )}
          </p>
          <ul className="wm-holiday-list">
            {active.map((d) => {
              const reason = nonSchoolDays[d];
              const rawLabel = "label" in reason ? reason.label : "عطلة";
              const label = isFr ? localizeMetaValue(rawLabel, lang) : rawLabel;
              return (
                <li key={d}>
                  <span className="wm-h-date">{d}</span>
                  <span className="wm-h-label">{label}</span>
                  <button
                    type="button"
                    className="wm-exempt-btn"
                    onClick={() => onRemove(d)}
                  >
                    {t("استثنِ", "Exclure")}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      <details className="wm-fixed">
        <summary>
          {t(
            `العطل الرسمية الثابتة (${FIXED_HOLIDAYS.length})`,
            `Congés officiels fixes (${FIXED_HOLIDAYS.length})`
          )}
        </summary>
        <ul>
          {FIXED_HOLIDAYS.map((h) => (
            <li key={h.month + "-" + h.day}>
              {String(h.day).padStart(2, "0")}/{String(h.month).padStart(2, "0")} — {h.label_ar}
            </li>
          ))}
        </ul>
      </details>
    </details>
  );
}
