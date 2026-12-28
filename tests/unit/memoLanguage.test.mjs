/* ============================================================
   اختبار لغة المذكرة (العربية / الفرنسية) المشتركة:
   ترجمة المعطيات، تواريخ الفرنسية، وبناء ورقة الأسبوع بالفرنسية.
   ============================================================ */
import assert from "node:assert/strict";
import test from "node:test";

import {
  formatLongDateInLang,
  groupLabelInLang,
  levelLabelInLang,
  localizeMetaValue,
  stageOptionLabelInLang,
  subjectNameInLang,
  weekOptionLabelInLang,
} from "../../src/lib/memo-language.ts";
import { dayToMemoSheets } from "../../src/components/week-memo/week-day-to-memo.ts";
import { makeInitialState } from "../../src/components/timetable/defaults.ts";

test("1: ترجمة معطيات الترويسة من العربية إلى الفرنسية والعكس", () => {
  assert.equal(localizeMetaValue("المرحلة الثانية", "fr"), "Étape 2");
  assert.equal(localizeMetaValue("Étape 3", "ar"), "المرحلة الثالثة");
  assert.equal(localizeMetaValue("الأسبوع الأول", "fr"), "Semaine 1");
  assert.equal(localizeMetaValue("Semaine 7", "ar"), "الأسبوع السابع");
  assert.equal(localizeMetaValue("اليوم التربوي الأول", "fr"), "Jour pédagogique 1");
  assert.equal(localizeMetaValue("Jour pédagogique 2", "ar"), "اليوم التربوي الثاني");
  assert.equal(localizeMetaValue("اليوم الأول", "fr"), "Jour 1");
  assert.equal(localizeMetaValue("الحصة 3", "fr"), "Séance 3");
  assert.equal(localizeMetaValue("المستوى الأول", "fr"), "Niveau 1");
  assert.equal(localizeMetaValue("الفوج الأول", "fr"), "Groupe 1");
  assert.equal(localizeMetaValue("الرياضيات", "fr"), "Mathématiques");
  assert.equal(localizeMetaValue("Mathématiques", "ar"), "الرياضيات");
  /* النص المخصّص يبقى كما كتبه الأستاذ(ة) */
  assert.equal(localizeMetaValue("Étape 2 — Projet", "ar"), "Étape 2 — Projet");
});

test("2: التاريخ الطويل بالفرنسية", () => {
  const fr = formatLongDateInLang("2026-12-24", "fr");
  assert.ok(fr.includes("jeudi 24 décembre 2026"), fr);
});

test("3: تسميات المرحلة والأسبوع والمستوى والمادة", () => {
  assert.equal(
    stageOptionLabelInLang({ title_ar: "المرحلة الأولى", title_fr: "Étape 1" }, 0, "ar"),
    "المرحلة الثانية"
  );
  assert.equal(
    stageOptionLabelInLang({ title_ar: "المرحلة الأولى", title_fr: "Étape 1" }, 0, "fr"),
    "Étape 2"
  );
  assert.equal(
    stageOptionLabelInLang({ title_ar: "الفترة الأولى", title_fr: "PÉRIODE 1 · Je me présente" }, 0, "fr"),
    "PÉRIODE 1 · Je me présente"
  );
  assert.equal(
    weekOptionLabelInLang({ weekNumber: 1, title_ar: "الأسبوع الأول", title_fr: "Semaine 1" }, "fr"),
    "Semaine 1"
  );
  assert.equal(levelLabelInLang(4, "المستوى الرابع", "fr"), "Niveau 4");
  assert.equal(groupLabelInLang("الفوج الثاني", "fr"), "Groupe 2");
  assert.equal(subjectNameInLang("french", "اللغة الفرنسية", "fr"), "Français");
});

test("4: بناء ورقة اليوم في مذكرة الأسبوع بالفرنسية يحوّل الترويسة", () => {
  const state = makeInitialState();
  const day = {
    date: "2026-12-28",
    dayId: "mon",
    weekNumber: 1,
    lessons: [
      {
        id: "L-1",
        periodId: "p1",
        block: "morning",
        timeFrom: "08:00",
        timeTo: "09:00",
        breakMinutes: 0,
        subjectId: "fr",
        subjectCode: "french",
        levelNumber: 1,
        levelLabel: "المستوى الأول",
        groupLabel: "الفوج الأول",
        sessionNumber: 1,
        sessionOrdinal: 1,
        component: "Vocabulaire",
        topic: "Bonjour !",
        objectives: "Objectif",
        stages: "Étapes",
        edited: false,
      },
    ],
  };
  const opts = {
    profile: {
      institution: "École",
      teacher: "Professeur",
      director: "",
      inspector: "",
      academicYear: "2026/2027",
    },
    weekNumber: 1,
    stageIndex: 0,
    subjectNames: { fr: "اللغة الفرنسية" },
    dayOrdinal: 0,
    lang: "fr",
  };
  const sheets = dayToMemoSheets(day, opts);
  assert.equal(sheets.length, 1);
  const memo = sheets[0].memo;
  assert.equal(memo.stage, "Étape 2");
  assert.equal(memo.week, "Semaine 1");
  assert.equal(memo.day, "Jour 1");
  assert.equal(memo.level, "Niveau 1");
  assert.equal(memo.subject, "Français");
  assert.equal(memo.lessons[0].levelLabel, "Niveau 1");
  assert.equal(memo.lessons[0].groupLabel, "Groupe 1");

  const arSheets = dayToMemoSheets(day, { ...opts, lang: "ar" });
  assert.equal(arSheets[0].memo.stage, "المرحلة رقم 2");
  assert.equal(arSheets[0].memo.day, "اليوم الأول");
  assert.equal(arSheets[0].memo.level, "المستوى الأول");
  assert.equal(arSheets[0].memo.subject, "اللغة الفرنسية");
  assert.equal(state.days.length > 0, true);
});
