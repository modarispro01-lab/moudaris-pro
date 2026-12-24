/* ============================================================
   اختبار ربط الخرائط الذهنية للمدرسة الرائدة (المواد الأربعة)
   بالمفاتيح: المستوى + المرحلة + الأسبوع + الحصة
   ============================================================ */
import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";

import {
  findRaidaMindMap,
  collectRaidaMapsFromWeeks,
} from "../../src/lib/raida-mind-maps.ts";
import mathData from "../../src/data/mind-maps/riyadiyat.ts";
import arabicData from "../../src/data/mind-maps/arabic.ts";
import frenchData from "../../src/data/mind-maps/french.ts";
import scienceData from "../../src/data/mind-maps/science.ts";

const withSubject = (subjectCode, subjectName) => ({
  subjectCode,
  subjectName,
  stageIndex: 0,
  levelNumber: 1,
  levelLabel: "المستوى الأول",
  weekNumber: 1,
  sessionNumber: 1,
});

test("1: حصة رياضيات في المرحلة الثانية تجد خطاطتها الرسمية", () => {
  const res = findRaidaMindMap(withSubject("math", "الرياضيات"));
  assert.ok(res && res.status === "found");
  assert.equal(res.src, "/mind-maps/riyadiyat/marhala2/m1/w01-s01.avif");
  assert.equal(res.stageLabel, "المرحلة الثانية");
  assert.equal(res.weekLabel, "الأسبوع الأول");
  assert.equal(res.sessionNumber, 1);
});

test("2: المرحلة الثالثة (stageIndex=1) تُربط بملفات marhala3", () => {
  const res = findRaidaMindMap({
    ...withSubject("math", "الرياضيات"),
    stageIndex: 1,
    levelNumber: 4,
    levelLabel: "المستوى الرابع",
    weekNumber: 2,
    sessionNumber: 5,
  });
  assert.ok(res && res.status === "found");
  assert.equal(res.src, "/mind-maps/riyadiyat/marhala3/m4/w02-s05.avif");
  assert.equal(res.stageLabel, "المرحلة الثالثة");
  assert.equal(res.weekLabel, "الأسبوع الثاني");
});

test("3: الحصتان 4 و5 من الأسبوع الرابع (المستوى الرابع/الثانية) صفحات تنبيه", () => {
  for (const sessionNumber of [4, 5]) {
    const res = findRaidaMindMap({
      ...withSubject("math", "الرياضيات"),
      levelNumber: 4,
      levelLabel: "المستوى الرابع",
      weekNumber: 4,
      sessionNumber,
    });
    assert.ok(res && res.status === "missing");
    assert.equal(res.reason, "notice");
  }
});

test("4: اللغة العربية — الحصة السادسة موجودة في الخطاطات", () => {
  const res = findRaidaMindMap({
    ...withSubject("arabic", "اللغة العربية"),
    stageIndex: 1,
    levelNumber: 3,
    levelLabel: "المستوى الثالث",
    weekNumber: 2,
    sessionNumber: 6,
  });
  assert.ok(res && res.status === "found");
  assert.equal(res.src, "/mind-maps/arabic/marhala3/m3/w02-s06.avif");
});

test("5: اللغة العربية — الحصة غير المنشورة تُرجع missing", () => {
  const res = findRaidaMindMap({
    ...withSubject("arabic", "اللغة العربية"),
    weekNumber: 6,
    sessionNumber: 2,
  });
  assert.ok(res && res.status === "missing");
  assert.equal(res.reason, "not-published");
});

test("6: اللغة الفرنسية — المرحلة الثالثة والمستوى الرابع", () => {
  const res = findRaidaMindMap({
    ...withSubject("french", "اللغة الفرنسية"),
    stageIndex: 1,
    levelNumber: 4,
    levelLabel: "المستوى الرابع",
    weekNumber: 1,
    sessionNumber: 5,
  });
  assert.ok(res && res.status === "found");
  assert.equal(res.src, "/mind-maps/french/marhala3/m4/w01-s05.avif");
});

test("7: النشاط العلمي — الحصة الثانية وخطاطة أسبوع التقويم", () => {
  const res = findRaidaMindMap({
    ...withSubject("science", "النشاط العلمي"),
    sessionNumber: 2,
  });
  assert.ok(res && res.status === "found");
  assert.equal(res.src, "/mind-maps/science/marhala2/m1/w01-s02.avif");

  const evalMap = findRaidaMindMap({
    ...withSubject("science", "النشاط العلمي"),
    levelNumber: 3,
    levelLabel: "المستوى الثالث",
    weekNumber: 6,
    sessionNumber: 1,
  });
  assert.ok(evalMap && evalMap.status === "found");
  assert.equal(evalMap.src, "/mind-maps/science/marhala2/m3/w06-s01.avif");

  const missing = findRaidaMindMap({
    ...withSubject("science", "النشاط العلمي"),
    weekNumber: 6,
    sessionNumber: 1,
  });
  assert.ok(missing && missing.status === "missing");
  assert.equal(missing.reason, "notice");
});

test("8: المواد الأخرى والمراحل خارج النطاق لا تُعرض لها خرائط", () => {
  assert.equal(
    findRaidaMindMap({ ...withSubject("tamazight", "اللغة الأمازيغية") }),
    null
  );
  assert.equal(findRaidaMindMap({ ...withSubject("math", "الرياضيات"), stageIndex: 2 }), null);
});

test("9: الأسابيع القديمة بلا subjectCode تُعرَّف من الاسم", () => {
  const res = findRaidaMindMap({ ...withSubject(null, "الرياضيات") });
  assert.ok(res && res.status === "found");
});

test("11: تجميع خرائط أسبوع/مرحلة للطباعة يحافظ على الترتيب ويزيل التكرار", () => {
  const lesson = (patch) => ({
    subjectId: "math",
    subjectCode: "math",
    levelNumber: 1,
    levelLabel: "المستوى الأول",
    sessionNumber: 1,
    contentWeek: 1,
    ...patch,
  });
  const week = (weekNumber, days) => ({
    id: `w-${weekNumber}`,
    weekNumber,
    days,
  });
  const weeks = [
    week(1, [
      {
        date: "2026-12-21",
        dayId: "mon",
        weekNumber: 1,
        lessons: [
          lesson({}),
          lesson({ subjectId: "ar", subjectCode: "arabic", sessionNumber: 2 }),
          /* حصة غير منشورة: يجب تجاهلها */
          lesson({ subjectId: "sci", subjectCode: "science", sessionNumber: 1, contentWeek: 6 }),
        ],
      },
      {
        date: "2026-12-22",
        dayId: "tue",
        weekNumber: 1,
        skip: { kind: "weekend" },
        lessons: [lesson({ subjectId: "fr", subjectCode: "french", sessionNumber: 3 })],
      },
    ]),
    week(2, [
      {
        date: "2026-12-28",
        dayId: "mon",
        weekNumber: 2,
        lessons: [
          lesson({ contentWeek: 2 }),
          /* تكرار لنفس خريطة الأسبوع الأول: لا يُضاف مرتين */
          lesson({ subjectId: "ar", subjectCode: "arabic", sessionNumber: 2, contentWeek: 1 }),
        ],
      },
    ]),
  ];
  const maps = collectRaidaMapsFromWeeks(weeks, {
    stageIndex: 0,
    subjectNames: {
      math: "الرياضيات",
      ar: "اللغة العربية",
      fr: "اللغة الفرنسية",
      sci: "النشاط العلمي",
    },
  });
  assert.deepEqual(
    maps.map((m) => m.src),
    [
      "/mind-maps/riyadiyat/marhala2/m1/w01-s01.avif",
      "/mind-maps/arabic/marhala2/m1/w01-s02.avif",
      "/mind-maps/riyadiyat/marhala2/m1/w02-s01.avif",
    ]
  );
});

test("10: كل صورة في الفهارس الأربعة موجودة فعلاً داخل public", () => {
  const root = path.resolve(process.cwd(), "public");
  const packs = [
    ["riyadiyat", mathData],
    ["arabic", arabicData],
    ["french", frenchData],
    ["science", scienceData],
  ];
  let total = 0;
  for (const [folder, pack] of packs) {
    const entries = Object.values(pack.maps);
    assert.ok(entries.length > 0, `فهرس فارغ: ${folder}`);
    for (const rel of entries) {
      const p = path.join(root, "mind-maps", folder, rel);
      assert.ok(fs.existsSync(p), `صورة مفقودة: ${folder}/${rel}`);
      total += 1;
    }
  }
  assert.ok(total >= 900);
});
