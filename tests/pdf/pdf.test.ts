import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import PDFDocument from 'pdfkit';
import {
  containsArabic,
  drawParagraph,
  layoutParagraph,
} from '@/lib/pdf/arabic';
import {
  ensureFontFiles,
  pdfFileName,
  pdfVerificationSummary,
  renderPlanPdf,
  type PdfTemplate,
} from '@/lib/pdf/planPdf';
import type { PlanDto } from '@/lib/plans';

const fontRegular = path.join(process.cwd(), 'src', 'assets', 'fonts', 'Amiri-Regular.ttf');
const fontBold = path.join(process.cwd(), 'src', 'assets', 'fonts', 'Amiri-Bold.ttf');

function makePlan(overrides: Partial<PlanDto> = {}): PlanDto {
  const phases = [
    ['PREPARATION', 'التهيئة واستحضار المكتسبات', 'مراجعة المكتسبات السابقة وربطها بالدرس الجديد.'],
    ['MODELING', 'النمذجة — أنا أفعل', 'تقديم النموذج خطوة بخطوة مع التفكير بصوت مرتفع.'],
    ['GUIDED_PRACTICE', 'الممارسة الموجهة — نحن نفعل', 'إنجاز أنشطة موجهة مع تغذية راجعة فورية.'],
    ['INDEPENDENT_PRACTICE', 'الممارسة المستقلة — أنتم تفعلون', 'إنجاز التمرين الفردي والتحقق من الاستيعاب.'],
    ['ASSESSMENT_REMEDIATION', 'التقويم والدعم والمعالجة', 'تقويم تحقق الهدف ورصد التعثرات.'],
  ].map(([phase, titleAr, teacherActivity], index) => ({
    id: `phase-${index}`,
    phase,
    titleAr,
    teacherActivity,
    learnerActivity: 'يشارك المتعلم(ة) في النشاط ويطرح أسئلته.',
    durationMinutes: [10, 13, 15, 11, 11][index],
    order: index + 1,
    origin: 'SOURCE',
    notes: null,
    isModified: false,
  }));

  return {
    id: 'plan-test-12345678',
    academicYear: '2026/2027',
    regionName: 'الرباط',
    directorateName: 'الرباط',
    schoolName: 'مدرسة النهضة',
    teacherName: 'أستاذة تجريبية',
    levelId: 2,
    subjectId: 1,
    lessonId: 'lesson-test',
    pathway: 'المسار الواحد',
    weekNumber: 5,
    sessionNumber: 3,
    lessonNumber: 12,
    planDate: '2026-10-25',
    durationMinutes: 60,
    title: 'جمع الأعداد إلى 99 — وضعيات مسألية',
    objective: 'أن يتمكن المتعلم(ة) من جمع عددين لا يتجاوز مجموعهما 99.',
    competency: 'حل وضعيات مسألية بسيطة باستعمال الجمع.',
    prerequisites: 'قراءة وكتابة الأعداد إلى 99.',
    materials: 'المعداد، بطاقات الأعداد، السبورة.',
    assessment: 'تمرين تقويمي قصير.',
    remediation: 'دعم فردي للمتعثرين.',
    notes: 'ملاحظة: مذكرة تجريبية للاختبار الآلي.',
    template: 'formal',
    status: 'DRAFT',
    contentOrigin: 'SOURCE',
    sourceSnapshot: { capturedAt: '2026-10-25T00:00:00.000Z' },
    createdAt: '2026-10-25T10:00:00.000Z',
    updatedAt: '2026-10-25T10:00:00.000Z',
    version: 1,
    level: { id: 2, name: 'المستوى الثاني' },
    subject: { id: 1, name: 'الرياضيات' },
    lesson: {
      id: 'lesson-test',
      title: 'جمع الأعداد إلى 99',
      lessonNumber: 12,
      pathway: 'المسار الواحد',
      pageRef: 'ص 45',
      verificationStatus: 'LEGACY_UNVERIFIED',
      origin: 'IMPORTED',
      source: {
        id: 'source-test',
        title: 'مصفوفة الدروس التراثية',
        publisher: 'مصدر غير رسمي',
        url: null,
        provenance: 'TEACHER_AUTHORED',
        verificationStatus: 'LEGACY_UNVERIFIED',
        checksum: null,
      },
      unit: { id: 'unit-test', title: 'الأعداد والحساب', periodNumber: 2 },
    },
    phases,
    ...overrides,
  };
}

function countPages(buffer: Buffer): number {
  return (buffer.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length;
}

test('font files are embedded and available', () => {
  assert.doesNotThrow(ensureFontFiles);
  assert.ok(fs.statSync(fontRegular).size > 100_000);
  assert.ok(fs.statSync(fontBold).size > 100_000);
});

test('Arabic detection and layout keep RTL base direction', () => {
  assert.equal(containsArabic('المذكرة اليومية'), true);
  assert.equal(containsArabic('Moudaris Pro 2026'), false);
  assert.equal(containsArabic('مذكرة Moudaris'), true);

  const doc = new PDFDocument({ size: 'A4', margin: 36 });
  doc.registerFont('amiri', fontRegular);
  doc.registerFont('amiri-bold', fontBold);
  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));
  const done = new Promise<Buffer>((resolve) => doc.on('end', () => resolve(Buffer.concat(chunks))));

  const layout = layoutParagraph(doc, 'المذكرة اليومية للتعليم الصريح', {
    x: 36,
    y: 36,
    width: 520,
    fontSize: 12,
    font: 'regular',
  });
  assert.equal(layout.base, 'rtl');
  assert.equal(layout.lines.length, 1);
  assert.ok(layout.height > 0);
  assert.ok(layout.spaceWidth > 0);

  const height = drawParagraph(doc, 'المذكرة اليومية للتعليم الصريح', {
    x: 36,
    y: 36,
    width: 520,
    fontSize: 12,
    font: 'regular',
    align: 'right',
  });
  assert.equal(height, layout.height);
  doc.end();
  return done.then((buffer) => {
    assert.ok(buffer.length > 1_000);
    assert.match(buffer.toString('latin1'), /^%PDF-/);
  });
});

test('layout wraps long lines and preserves explicit line breaks', () => {
  const doc = new PDFDocument({ size: 'A4', margin: 36 });
  doc.registerFont('amiri', fontRegular);
  const text = `${'كلمة عربية طويلة '.repeat(30)}\n\nسطر ثانٍ قصير`;
  const layout = layoutParagraph(doc, text, {
    x: 36,
    y: 36,
    width: 250,
    fontSize: 11,
  });
  assert.ok(layout.lines.length > 2);
  assert.ok(layout.lines.some((line) => line.length === 0));
  doc.end();
});

test('formal and compact PDFs are valid A4 documents with embedded Arabic fonts', async () => {
  const plan = makePlan();
  for (const template of ['formal', 'compact'] as PdfTemplate[]) {
    const buffer = await renderPlanPdf(plan, template);
    const header = buffer.subarray(0, 8).toString('latin1');
    assert.match(header, /^%PDF-/);
    assert.ok(buffer.length > 20_000, `${template} buffer too small`);
    assert.ok(countPages(buffer) >= 1, `${template} has no page`);
    const raw = buffer.toString('latin1');
    assert.match(raw, /\/MediaBox\s*\[\s*0\s+0\s+595\.2\d*\s+841\.8\d*\s*\]/);
    assert.match(raw, /\/BaseFont\s*\/[A-Z]{6}\+Amiri/);
    assert.match(raw, /\/ToUnicode/);
  }
});

test('long content paginates instead of overflowing a single page', async () => {
  const longText = Array.from(
    { length: 30 },
    (_, index) => `نشاط ${index + 1}: ينجز المتعلم التمرين ويشرح خطوات الحل أمام مجموعته.`,
  ).join('\n');
  const plan = makePlan({
    objective: longText,
    competency: longText,
    prerequisites: longText,
    materials: longText,
    assessment: longText,
    remediation: longText,
    notes: longText,
    phases: makePlan().phases.map((phase) => ({
      ...phase,
      teacherActivity: `${phase.teacherActivity}\n${longText}`,
      learnerActivity: longText,
    })),
  });
  const buffer = await renderPlanPdf(plan, 'formal');
  assert.ok(countPages(buffer) >= 2, `expected multiple pages, got ${countPages(buffer)}`);
});

test('source warnings are explicit for legacy and manual plans', () => {
  const legacy = makePlan();
  assert.match(pdfVerificationSummary(legacy), /غير رسمي/);
  assert.match(pdfVerificationSummary(legacy), /LEGACY_UNVERIFIED|بيانات تراثية/);

  const manual = makePlan({
    contentOrigin: 'MANUAL',
    lesson: null,
    lessonId: null,
  });
  assert.match(pdfVerificationSummary(manual), /يدوية/);
});

test('PDF file names are safe, deterministic and template-specific', () => {
  const plan = makePlan();
  assert.equal(pdfFileName(plan, 'formal'), 'moudaris-plan-2026-10-25-plan-tes-formal.pdf');
  assert.equal(pdfFileName(plan, 'compact'), 'moudaris-plan-2026-10-25-plan-tes-compact.pdf');
  assert.doesNotMatch(pdfFileName(plan, 'formal'), /[\\/:*?"<>|]/);
});

test('PDF metadata does not leak the device identifier', async () => {
  const plan = makePlan({
    deviceId: '11111111-1111-4111-8111-111111111111',
  } as unknown as PlanDto);
  const buffer = await renderPlanPdf(plan, 'formal');
  const raw = buffer.toString('latin1');
  assert.doesNotMatch(raw, /11111111-1111-4111-8111-111111111111/);
});
