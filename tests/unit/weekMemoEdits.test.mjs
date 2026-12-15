/* ============================================================
   اختبار وحدة الحفاظ على التعديلات اليدوية في مذكرة الأسبوع
   ------------------------------------------------------------
   • يستورد الدالة النقية الفعلية من week-memo-edits.ts.
   • يتحقق من أن «أعد التوليد» لا يمسح الموضوع/الأهداف/المراحل
     التي عدّلها الأستاذ(ة) يدوياً، ولا ينقلها إلى مادة أخرى.
   • التشغيل: node --test tests/unit/weekMemoEdits.test.mjs
   ============================================================ */
import assert from "node:assert/strict";
import test from "node:test";

import { mergeManualEdits } from "../../src/lib/week-memo-edits.ts";

function lesson(overrides = {}) {
  return {
    id: "L-2026-12-14-p1-0",
    periodId: "p1",
    block: "morning",
    timeFrom: "08:00",
    timeTo: "09:00",
    breakMinutes: 0,
    subjectId: "math",
    subjectCode: "math",
    levelNumber: 1,
    levelLabel: "الأولى",
    groupLabel: "الفوج 1",
    sessionNumber: 1,
    sessionOrdinal: 1,
    component: "رياضيات",
    topic: "الموضوع الرسمي",
    objectives: "الأهداف الرسمية",
    stages: "المراحل الرسمية",
    materials: "الوسائل الرسمية",
    edited: false,
    ...overrides,
  };
}

function week(days) {
  return {
    id: "2026-12-14",
    weekNumber: 1,
    stageId: "stage-1",
    isoWeekStart: "2026-12-14",
    generatedFrom: "timetable",
    generatedAt: "2026-12-14T00:00:00.000Z",
    days,
  };
}

function day(date, lessons, extra = {}) {
  return { date, dayId: "mon", weekNumber: 1, cycleDay: 1, lessons, ...extra };
}

test("1: إعادة التوليد تحفظ الموضوع والأهداف والمراحل المعدّلة يدوياً", () => {
  const previous = week([
    day("2026-12-14", [
      lesson({
        topic: "موضوع عدّله الأستاذ",
        objectives: "أهداف عدّلها الأستاذ",
        stages: "مراحل عدّلها الأستاذ",
        edited: true,
      }),
    ]),
  ]);
  const generated = week([day("2026-12-14", [lesson()])]);

  const { week: merged, preservedLessons } = mergeManualEdits(generated, previous);
  assert.equal(preservedLessons, 1);
  const result = merged.days[0].lessons[0];
  assert.equal(result.topic, "موضوع عدّله الأستاذ");
  assert.equal(result.objectives, "أهداف عدّلها الأستاذ");
  assert.equal(result.stages, "مراحل عدّلها الأستاذ");
  assert.equal(result.edited, true);
});

test("2: الحصص غير المعدّلة تأخذ المحتوى الرسمي الجديد", () => {
  const previous = week([day("2026-12-14", [lesson({ edited: false })])]);
  const generated = week([
    day("2026-12-14", [lesson({ topic: "موضوع رسمي محدّث" })]),
  ]);

  const { week: merged, preservedLessons } = mergeManualEdits(generated, previous);
  assert.equal(preservedLessons, 0);
  assert.equal(merged.days[0].lessons[0].topic, "موضوع رسمي محدّث");
  assert.equal(merged.days[0].lessons[0].edited, false);
});

test("3: لا ينتقل التعديل إلى مادة أخرى بنفس المعرّف", () => {
  const previous = week([
    day("2026-12-14", [
      lesson({ subjectId: "arabic", subjectCode: "arabic", topic: "موضوع العربية", edited: true }),
    ]),
  ]);
  const generated = week([
    day("2026-12-14", [
      lesson({ subjectId: "math", subjectCode: "math", topic: "موضوع الرياضيات" }),
    ]),
  ]);

  const { week: merged, preservedLessons } = mergeManualEdits(generated, previous);
  assert.equal(preservedLessons, 0);
  assert.equal(merged.days[0].lessons[0].topic, "موضوع الرياضيات");
});

test("4: الحقول المحفوظة جزئياً فقط تُطبَّق دون المساس بباقي التوليد", () => {
  const previous = week([
    day("2026-12-14", [
      lesson({
        topic: "موضوع عدّله الأستاذ",
        objectives: "أهداف رسمية قديمة",
        timeFrom: "08:00",
        edited: true,
        editedFields: ["topic"],
      }),
    ]),
  ]);
  const generated = week([
    day("2026-12-14", [
      lesson({
        topic: "موضوع رسمي جديد",
        objectives: "أهداف رسمية جديدة",
        timeFrom: "09:00",
      }),
    ]),
  ]);

  const { week: merged } = mergeManualEdits(generated, previous);
  const result = merged.days[0].lessons[0];
  assert.equal(result.topic, "موضوع عدّله الأستاذ");
  assert.equal(result.objectives, "أهداف رسمية جديدة");
  assert.equal(result.timeFrom, "09:00");
});

test("5: التخطي اليدوي يبقى والتخطي التقويمي يُطبَّق", () => {
  const previous = week([
    day("2026-12-14", [lesson()], { skip: { kind: "teacher-absence", label: "غياب الأستاذ" } }),
    day("2026-12-15", [lesson()], { skip: { kind: "manual-skip", label: "عطلة" } }),
  ]);
  const generated = week([
    day("2026-12-14", [lesson()]),
    day("2026-12-15", [lesson()], {
      skip: { kind: "official-holiday", id: "h1", label: "عطلة رسمية" },
    }),
  ]);

  const { week: merged, preservedDays } = mergeManualEdits(generated, previous);
  assert.equal(preservedDays, 1);
  assert.equal(merged.days[0].skip?.kind, "teacher-absence");
  assert.equal(merged.days[1].skip?.kind, "official-holiday");
});
