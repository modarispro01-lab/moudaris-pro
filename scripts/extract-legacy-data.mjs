#!/usr/bin/env node
/**
 * Extracts the legacy curriculum object from public/apps/moudhira.html.
 * The legacy file remains the source of truth for the existing curriculum
 * matrix; this script only produces a reviewable JSON snapshot.
 *
 * Usage: node scripts/extract-legacy-data.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = path.resolve(import.meta.dirname, '..');
const legacyPath = path.join(root, 'public', 'apps', 'moudhira.html');
const outDir = path.join(root, 'data', 'curriculum');
const outPath = path.join(outDir, 'legacy-curriculum.json');

const html = fs.readFileSync(legacyPath, 'utf8');
const marker = 'const allData = ';
const start = html.indexOf(marker);
if (start < 0) throw new Error('allData marker not found');

let i = start + marker.length;
let depth = 0;
let quote = null;
let escaped = false;
let end = -1;

for (; i < html.length; i++) {
  const ch = html[i];
  if (quote) {
    if (escaped) escaped = false;
    else if (ch === '\\') escaped = true;
    else if (ch === quote) quote = null;
    continue;
  }
  if (ch === '"' || ch === "'" || ch === '`') {
    quote = ch;
    continue;
  }
  if (ch === '{') depth++;
  if (ch === '}') {
    depth--;
    if (depth === 0) {
      end = i + 1;
      break;
    }
  }
}

if (end < 0) throw new Error('Could not find the end of allData');
const objectText = html.slice(start + marker.length, end);
const allData = vm.runInNewContext(`(${objectText})`, Object.create(null), { timeout: 5000 });

const stats = {
  levels: 0,
  subjects: 0,
  pathways: 0,
  lessons: 0,
  byLevel: {},
  bySubject: {},
  byLevelSubject: {},
  lessonNumbers: {},
};

for (const [level, subjects] of Object.entries(allData)) {
  stats.levels++;
  stats.byLevel[level] = { subjects: 0, pathways: 0, lessons: 0 };
  for (const [subject, pathways] of Object.entries(subjects)) {
    stats.subjects++;
    stats.byLevel[level].subjects++;
    const key = `${level} / ${subject}`;
    stats.byLevelSubject[key] = 0;
    for (const [, lessons] of Object.entries(pathways)) {
      stats.pathways++;
      stats.byLevel[level].pathways++;
      stats.byLevel[level].lessons += lessons.length;
      stats.lessons += lessons.length;
      stats.bySubject[subject] = (stats.bySubject[subject] || 0) + lessons.length;
      stats.byLevelSubject[key] += lessons.length;
      for (const lesson of lessons) {
        const n = Number(lesson.lesson);
        stats.lessonNumbers[n] = (stats.lessonNumbers[n] || 0) + 1;
      }
    }
  }
}

const payload = {
  generatedAt: new Date().toISOString(),
  sourceFile: 'public/apps/moudhira.html',
  sourceVersion: 'legacy-v5.0',
  provenance: 'LEGACY_UNVERIFIED',
  note:
    'Curriculum matrix extracted from the existing Moudaris Pro daily planner. It is preserved as legacy content and is NOT presented as an official Ministry document. Lesson rows are validated structurally, then imported with verificationStatus=LEGACY_UNVERIFIED.',
  stats,
  data: allData,
};

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(payload, null, 2), 'utf8');

console.log(`Wrote ${outPath}`);
console.log(JSON.stringify(stats, null, 2));
