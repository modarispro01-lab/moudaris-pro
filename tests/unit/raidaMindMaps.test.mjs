/* ============================================================
   اختبار ربط الخرائط الذهنية للمدرسة الرائدة (الرياضيات)
   بالمفاتيح: المستوى + المرحلة + الأسبوع + الحصة
   ============================================================ */
import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";

import { findRaidaMindMap } from "../../src/lib/raida-mind-maps.ts";
import raidaData from "../../src/data/mind-maps/riyadiyat.ts";

const base = {
  subjectCode: "math",
  subjectName: "الرياضيات",
  stageIndex: 0,
  levelNumber: 1,
  levelLabel: "المستوى الأول",
  weekNumber: 1,
  sessionNumber: 1,
};

test("1: حصة رياضيات في المرحلة الثانية تجد خطاطتها الرسمية", () => {
  const res = findRaidaMindMap(base);
  assert.ok(res && res.status === "found");
  assert.equal(res.src, "/mind-maps/riyadiyat/marhala2/m1/w01-s01.webp");
  assert.equal(res.stageLabel, "المرحلة الثانية");
  assert.equal(res.weekLabel, "الأسبوع الأول");
  assert.equal(res.sessionNumber, 1);
});

test("2: المرحلة الثالثة (stageIndex=1) تُربط بملفات marhala3", () => {
  const res = findRaidaMindMap({
    ...base,
    stageIndex: 1,
    levelNumber: 4,
    levelLabel: "المستوى الرابع",
    weekNumber: 2,
    sessionNumber: 5,
  });
  assert.ok(res && res.status === "found");
  assert.equal(res.src, "/mind-maps/riyadiyat/marhala3/m4/w02-s05.webp");
  assert.equal(res.stageLabel, "المرحلة الثالثة");
  assert.equal(res.weekLabel, "الأسبوع الثاني");
});

test("3: الحصتان 4 و5 من الأسبوع الرابع (المستوى الرابع/الثانية) صفحات تنبيه", () => {
  for (const sessionNumber of [4, 5]) {
    const res = findRaidaMindMap({
      ...base,
      levelNumber: 4,
      levelLabel: "المستوى الرابع",
      weekNumber: 4,
      sessionNumber,
    });
    assert.ok(res && res.status === "missing");
    assert.equal(res.reason, "notice");
  }
});

test("4: الأسابيع غير المنشورة لا تُخترع لها خرائط", () => {
  const res = findRaidaMindMap({
    ...base,
    stageIndex: 1,
    weekNumber: 5,
    sessionNumber: 1,
  });
  assert.ok(res && res.status === "missing");
  assert.equal(res.reason, "not-published");
});

test("5: المواد الأخرى والمراحل خارج النطاق لا تُعرض لها خرائط", () => {
  assert.equal(findRaidaMindMap({ ...base, subjectCode: "arabic", subjectName: "اللغة العربية" }), null);
  assert.equal(findRaidaMindMap({ ...base, stageIndex: 2 }), null);
});

test("6: الأسابيع القديمة بلا subjectCode تُعرَّف من الاسم", () => {
  const res = findRaidaMindMap({ ...base, subjectCode: null });
  assert.ok(res && res.status === "found");
});

test("7: كل صورة في الفهرس موجودة فعلاً داخل public", () => {
  const root = path.resolve(process.cwd(), "public");
  const entries = Object.values(raidaData.maps);
  assert.ok(entries.length > 0);
  for (const rel of entries) {
    const p = path.join(root, "mind-maps", "riyadiyat", rel);
    assert.ok(fs.existsSync(p), `صورة مفقودة: ${rel}`);
  }
});
