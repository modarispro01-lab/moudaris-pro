#!/usr/bin/env node
/**
 * حارس الطباعة — فحص ساكن لملفات CSS.
 *
 * يمنع تكرار العطل الذي جعل مذكرة التعليم الصريح ومذكرة الأسبوع تُطبع أوراقاً
 * بيضاء: قاعدة عامة `body * { visibility: hidden }` داخل @media print تُخفي
 * كل الوثائق. الإخفاء مسموح فقط إذا كان مشروطاً بـ :has(...) ليخص مساراً واحداً.
 *
 * التشغيل: npm run check:print-css
 */
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const files = [
  "src/app/globals.css",
  "src/app/styles/theme.css",
  "src/app/styles/print-isolation.css",
  "src/app/styles/print-sheets.css",
  "src/app/styles/timetable-editor.css",
  "src/app/styles/overrides.css",
  "src/components/daily-memo/memo.css",
  "src/components/week-memo/week-memo.css",
];

let failed = false;
const report = [];

/** يستخرج كل كتلة تُخفي العناصر العامة داخل سياق الطباعة */
function findUnscopedHideRules(css) {
  const hits = [];
  const re = /([^{}]+)\{([^{}]*visibility\s*:\s*hidden[^{}]*)\}/gi;
  let m;
  while ((m = re.exec(css)) !== null) {
    const selector = m[1].split("}").pop().trim().replace(/\s+/g, " ");
    const before = css.slice(0, m.index);
    const printIdx = before.lastIndexOf("@media print");
    if (printIdx === -1) continue;
    const closes = (before.slice(printIdx).match(/\}/g) || []).length;
    const opens = (before.slice(printIdx).match(/\{/g) || []).length;
    if (closes >= opens) continue; // @media print أُغلق قبل هذه الكتلة

    const isBroad = /(^|,\s*)(body\s*\*|html\s+body\s*\*|body\s+[a-z*])/i.test(selector);
    const isScoped = selector.includes(":has(") || selector.includes(".");

    if (isBroad && !selector.includes(":has(") && !isScoped) {
      hits.push(selector);
    }
  }
  return hits;
}

for (const rel of files) {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) {
    report.push(`⚠️  ${rel}: غير موجود (تخطٍ)`);
    continue;
  }
  const css = fs.readFileSync(abs, "utf8");
  const hits = findUnscopedHideRules(css);
  if (hits.length) {
    failed = true;
    report.push(`❌ ${rel}: قاعدة طباعة عامة تُخفي كل العناصر → ${hits.join(" | ")}`);
  } else {
    report.push(`✅ ${rel}: لا قواعد إخفاء عامة`);
  }
}

/* عقد العزل الموحّد: كل وثيقة طباعة تحمل print-document */
const isolationPath = path.join(root, "src/app/styles/print-isolation.css");
if (!fs.existsSync(isolationPath)) {
  failed = true;
  report.push("❌ src/app/styles/print-isolation.css مفقود");
} else {
  const css = fs.readFileSync(isolationPath, "utf8");
  if (!/body\s*>\s*\*:not\(\.print-document\)/.test(css)) {
    failed = true;
    report.push("❌ print-isolation.css: قاعدة الإخفاء الموحّدة body > *:not(.print-document) مفقودة");
  } else {
    report.push("✅ print-isolation.css: عقد العزل الموحّد موجود");
  }
  if (!/@media print[\s\S]*\.print-document\s*\{[\s\S]*display:\s*block/.test(css)) {
    failed = true;
    report.push("❌ print-isolation.css: قاعدة إظهار .print-document مفقودة");
  } else {
    report.push("✅ print-isolation.css: إظهار .print-document عند الطباعة");
  }
}

/* كل جذر طباعة في المكوّنات يجب أن يحمل الصنف */
for (const [rel, needle] of [
  ["src/components/daily-memo/DailyMemoApp.tsx", "memo-print-portal"],
  ["src/components/week-memo/WeekPrintSheet.tsx", "wm-print"],
  ["src/components/timetable/TimetableGenerator.tsx", "tt-print-portal"],
]) {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) {
    failed = true;
    report.push(`❌ ${rel}: غير موجود`);
    continue;
  }
  const src = fs.readFileSync(abs, "utf8");
  const okContract = new RegExp(`className="[^"]*${needle}[^"]*print-document[^"]*"`).test(src);
  if (okContract) report.push(`✅ ${rel}: الجذر يحمل print-document`);
  else {
    failed = true;
    report.push(`❌ ${rel}: الجذر ${needle} لا يحمل print-document`);
  }
}

/* قاعدة الإخفاء المشروطة بمسار «طباعة المذكرة» تعيش في print-sheets.css */
const sheetsPath = path.join(root, "src/app/styles/print-sheets.css");
if (!fs.existsSync(sheetsPath)) {
  failed = true;
  report.push("❌ src/app/styles/print-sheets.css مفقود");
} else {
  const css = fs.readFileSync(sheetsPath, "utf8");
  if (!/body:has\(\.planner-print-page\)\s*\*/.test(css)) {
    failed = true;
    report.push("❌ print-sheets.css: عزل الطباعة المشروط body:has(.planner-print-page) مفقود");
  } else {
    report.push("✅ print-sheets.css: عزل الطباعة مشروط بمسار المذكرة");
  }
  if (/(^|\n)\s*body\s*\*\s*\{/.test(css)) {
    failed = true;
    report.push("❌ print-sheets.css: ما زالت هناك قاعدة body * غير مشروطة");
  }
}

/* وثائق الأدوات يجب أن تحتوي قواعد طباعة صريحة */
for (const [rel, needle] of [
  ["src/components/daily-memo/memo.css", ".memo-print-portal"],
  ["src/components/week-memo/week-memo.css", ".wm-print"],
]) {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) continue;
  const css = fs.readFileSync(abs, "utf8");
  const hasPrint = /@media print/.test(css) && css.includes(needle);
  if (!hasPrint) {
    failed = true;
    report.push(`❌ ${rel}: قواعد طباعة ${needle} مفقودة`);
  } else {
    report.push(`✅ ${rel}: قواعد طباعة ${needle} موجودة`);
  }
}

console.log("حارس الطباعة — فحص CSS\n" + report.join("\n"));
if (failed) {
  console.error("\nفشل الفحص: عالج القواعد أعلاه قبل الدمج.");
  process.exit(1);
}
console.log("\nنجح الفحص.");
