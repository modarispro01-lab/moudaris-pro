/* ============================================================
   اختبار بداية المرحلة وسط الأسبوع (مذكرة الأسبوع)
   ------------------------------------------------------------
   السيناريو: المرحلة 2 تنتهي الأربعاء 16 دجنبر 2026،
   والمرحلة 3 تبدأ الخميس 17 دجنبر 2026.
   المطلوب: الخميس = اليوم الأول من الأسبوع التربوي 1،
   واستبعاد أيام الاثنين–الأربعاء من المرحلة الجديدة.
   التشغيل: node --import tsx --test tests/unit/weekMemoStageStart.test.mjs
   ============================================================ */
import assert from "node:assert/strict";
import test from "node:test";

import {
  cyclePositions,
  sessionCarryFor,
  sessionWeekBaseFor,
} from "../../src/lib/cycle-days.ts";
import { generateWeek } from "../../src/lib/week-memo-generator.ts";
import { buildStageWeeks } from "../../src/lib/stage-weeks.ts";
import { makeInitialState } from "../../src/components/timetable/defaults.ts";
import { loadCatalog } from "../../src/lib/enseignement-explicite.ts";

const calendar = { schoolYear: "2026/2027", added: [], removed: [] };
const STAGE_START = "2026-12-17"; // الخميس
const weekStart = "2026-12-14"; // الاثنين

test("1: بداية المرحلة الخميس تجعل الخميس اليوم الأول لا الرابع", () => {
  const positions = cyclePositions({
    stageStartIso: STAGE_START,
    targetWeekStart: weekStart,
    calendar,
  });
  assert.deepEqual(Object.keys(positions).sort(), ["fri", "sat", "thu"]);
  assert.deepEqual(positions.thu, { week: 1, day: 1, n: 1 });
  assert.deepEqual(positions.fri, { week: 1, day: 2, n: 2 });
  assert.deepEqual(positions.sat, { week: 1, day: 3, n: 3 });
});

test("2: الأسبوع التربوي يستمر بعد بداية وسط الأسبوع (6 أيام دراسية)", () => {
  const nextWeek = cyclePositions({
    stageStartIso: STAGE_START,
    targetWeekStart: "2026-12-21",
    calendar,
  });
  assert.deepEqual(nextWeek.mon, { week: 1, day: 4, n: 4 });
  assert.deepEqual(nextWeek.wed, { week: 1, day: 6, n: 6 });
  /* الخميس 24 دجنبر يبدأ الأسبوع التربوي 2 واليوم الأول فيه */
  assert.deepEqual(nextWeek.thu, { week: 2, day: 1, n: 7 });
});

test("3: حمل الحصص وقواعد الأسبوع التربوي يحترمان تاريخ البداية", () => {
  const opts = {
    stageStartIso: STAGE_START,
    calendar,
    dayOrder: ["mon", "tue", "wed", "thu", "fri", "sat"],
    keysForDay: () => ["math|1|1"],
  };
  const carry = sessionCarryFor({ ...opts, targetWeekStart: "2026-12-21" });
  assert.equal(carry.get("math|1|1"), 3); // الخميس + الجمعة + السبت فقط

  const bases = sessionWeekBaseFor({ ...opts, targetWeekStart: "2026-12-21" });
  assert.equal(bases.get("math|1|1|1") ?? 0, 0); // بداية الأسبوع التربوي 1 (بلا حمل سابق)
  assert.equal(bases.get("math|1|1|2"), 6); // بعد 6 أيام دراسية كاملة
});

function makeState() {
  const state = makeInitialState();
  state.days = ["mon", "tue", "wed", "thu", "fri", "sat"];
  state.info.levels = [
    { id: "lvl-1", name: "المستوى الأول", groups: ["1"], levelNumber: 1 },
  ];
  state.plans = Object.fromEntries(
    state.days.map((day) => [
      day,
      [
        {
          id: "p-" + day,
          start: "08:00",
          end: "09:00",
          label: "",
          isBreak: false,
          subjectId: "math",
          levelId: "lvl-1",
          group: "1",
        },
      ],
    ])
  );
  return state;
}

function lessonArgs(state, catalog) {
  const positions = cyclePositions({
    stageStartIso: STAGE_START,
    targetWeekStart: weekStart,
    calendar,
  });
  const cyclePosByDay = {};
  const cycleDayByDay = {};
  for (const [dayId, p] of Object.entries(positions)) {
    cyclePosByDay[dayId] = { week: p.week, day: p.day };
    cycleDayByDay[dayId] = p.day;
  }
  const opts = {
    stageStartIso: STAGE_START,
    calendar,
    dayOrder: ["mon", "tue", "wed", "thu", "fri", "sat"],
    keysForDay: () => ["math|1|1"],
  };
  return {
    state,
    catalog,
    stageIndex: 0,
    weekStart,
    stageStartIso: STAGE_START,
    nonSchoolDays: {},
    cyclePosByDay,
    cycleDayByDay,
    sessionCarry: sessionCarryFor({ ...opts, targetWeekStart: weekStart }),
    sessionWeekBase: sessionWeekBaseFor({ ...opts, targetWeekStart: weekStart }),
  };
}

test("4: المولّد يستبعد أيام ما قبل بداية المرحلة ويصحّح ترقيم الحصص", () => {
  const state = makeState();
  const catalog = loadCatalog();
  const { week } = generateWeek(lessonArgs(state, catalog));
  assert.deepEqual(
    week.days.map((d) => d.date),
    ["2026-12-17", "2026-12-18", "2026-12-19"]
  );
  assert.equal(week.days[0].weekNumber, 1);
  assert.deepEqual(
    week.days.map((d) => d.lessons[0]?.sessionOrdinal),
    [1, 2, 3]
  );
});

test("5: طباعة المرحلة لا تخلط مذكرة مرحلة سابقة لنفس الأسبوع", () => {
  const state = makeState();
  const catalog = loadCatalog();
  const stage2Week = {
    id: weekStart,
    weekNumber: 6,
    stageId: "stage-2",
    isoWeekStart: weekStart,
    generatedFrom: "timetable",
    generatedAt: "2026-12-14T00:00:00.000Z",
    days: [
      {
        date: "2026-12-14",
        dayId: "mon",
        cycleDay: 4,
        weekNumber: 6,
        lessons: [],
      },
      {
        date: "2026-12-17",
        dayId: "thu",
        cycleDay: 1,
        weekNumber: 1,
        lessons: [],
      },
    ],
  };
  const res = buildStageWeeks({
    state,
    catalog,
    stageIndex: 2, // المرحلة 3 (stage-3)
    stageStartIso: STAGE_START,
    calendar,
    savedWeeks: [stage2Week],
    maxWeeks: 1,
    maxDays: 3,
  });
  assert.equal(res.weeks.length, 1);
  const dates = res.weeks[0].days.map((d) => d.date);
  assert.deepEqual(dates, ["2026-12-17", "2026-12-18", "2026-12-19"]);
  assert.deepEqual(
    res.weeks[0].days.map((d) => d.cycleDay),
    [1, 2, 3]
  );
});
