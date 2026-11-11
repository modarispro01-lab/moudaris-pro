import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cleanText,
  createPlanSchema,
  formatZodError,
  lessonQuerySchema,
  parsePlanDate,
  planContextSchema,
  planListQuerySchema,
  preferencesSchema,
  sequenceSchema,
  updatePlanSchema,
} from '@/lib/validation';

const context = {
  academicYear: '2026/2027',
  regionName: 'الرباط',
  directorateName: 'الرباط',
  schoolName: 'مدرسة النهضة',
  teacherName: 'أستاذ تجريبي',
  levelId: 2,
  subjectId: 1,
  pathway: 'المسار الواحد',
  weekNumber: 3,
  sessionNumber: 2,
  planDate: '2026-10-25',
  durationMinutes: 60,
  template: 'formal',
  notes: '',
};

const phases = [
  {
    phase: 'PREPARATION',
    titleAr: 'التهيئة',
    teacherActivity: 'مراجعة',
    learnerActivity: 'مشاركة',
    durationMinutes: 10,
    order: 1,
  },
];

test('plan context applies defaults and coerces numeric fields', () => {
  const parsed = planContextSchema.parse({
    ...context,
    levelId: '3',
    subjectId: '2',
    durationMinutes: '90',
    template: undefined,
    notes: undefined,
  });
  assert.equal(parsed.levelId, 3);
  assert.equal(parsed.subjectId, 2);
  assert.equal(parsed.durationMinutes, 90);
  assert.equal(parsed.template, 'formal');
  assert.equal(parsed.notes, '');
});

test('invalid ISO dates and out-of-range values are rejected', () => {
  assert.equal(planContextSchema.safeParse({ ...context, planDate: '25/10/2026' }).success, false);
  assert.equal(planContextSchema.safeParse({ ...context, planDate: '2026-13-01' }).success, false);
  assert.equal(planContextSchema.safeParse({ ...context, planDate: '2026-02-30' }).success, false);
  assert.equal(planContextSchema.safeParse({ ...context, weekNumber: 0 }).success, false);
  assert.equal(planContextSchema.safeParse({ ...context, durationMinutes: 24 }).success, false);
  assert.equal(planContextSchema.safeParse({ ...context, durationMinutes: 241 }).success, false);
});

test('lesson mode requires a lesson id', () => {
  const result = createPlanSchema.safeParse({
    mode: 'lesson',
    context,
    status: 'DRAFT',
  });
  assert.equal(result.success, false);
  if (!result.success) {
    assert.match(formatZodError(result.error), /درس من المقرر/);
  }
});

test('manual mode requires the manual card and a usable title', () => {
  const missing = createPlanSchema.safeParse({ mode: 'manual', context });
  assert.equal(missing.success, false);

  const shortTitle = createPlanSchema.safeParse({
    mode: 'manual',
    context,
    manual: { title: 'أ' },
  });
  assert.equal(shortTitle.success, false);

  const valid = createPlanSchema.safeParse({
    mode: 'manual',
    context,
    manual: { title: 'درس يدوي جديد', objective: 'هدف' },
  });
  assert.equal(valid.success, true);
});

test('phase order must be unique', () => {
  const result = createPlanSchema.safeParse({
    mode: 'lesson',
    lessonId: 'lesson-1',
    context,
    phases: [phases[0], { ...phases[0], phase: 'MODELING' }],
  });
  assert.equal(result.success, false);
  if (!result.success) {
    assert.match(formatZodError(result.error), /ترتيب المراحل/);
  }
});

test('phase keys are restricted to the explicit-instruction model', () => {
  const result = createPlanSchema.safeParse({
    mode: 'lesson',
    lessonId: 'lesson-1',
    context,
    phases: [{ ...phases[0], phase: 'HOMEWORK' }],
  });
  assert.equal(result.success, false);
});

test('update schema accepts partial edits and rejects invalid status', () => {
  assert.equal(updatePlanSchema.safeParse({ title: 'عنوان محدث' }).success, true);
  assert.equal(updatePlanSchema.safeParse({ status: 'PUBLISHED' }).success, false);
  assert.equal(updatePlanSchema.safeParse({ title: 'أ' }).success, false);
});

test('sequence limits lesson count, spacing and start values', () => {
  const base = {
    context,
    lessonIds: ['a', 'b'],
    startDate: '2026-10-25',
    spacingDays: 1,
    sessionStart: 1,
    weekStart: 1,
  };
  assert.equal(sequenceSchema.safeParse(base).success, true);
  assert.equal(sequenceSchema.safeParse({ ...base, lessonIds: [] }).success, false);
  assert.equal(
    sequenceSchema.safeParse({ ...base, lessonIds: Array.from({ length: 21 }, (_, i) => `l${i}`) })
      .success,
    false,
  );
  assert.equal(sequenceSchema.safeParse({ ...base, spacingDays: 15 }).success, false);
});

test('preferences default to a formal 60-minute plan', () => {
  const parsed = preferencesSchema.parse({});
  assert.equal(parsed.defaultTemplate, 'formal');
  assert.equal(parsed.defaultDuration, 60);
  assert.equal(parsed.academicYear, '2026/2027');
});

test('list query clamps limit and coerces filters', () => {
  const parsed = planListQuerySchema.parse({ levelId: '1', subjectId: '2', limit: '25' });
  assert.equal(parsed.levelId, 1);
  assert.equal(parsed.subjectId, 2);
  assert.equal(parsed.limit, 25);
  assert.equal(planListQuerySchema.safeParse({ limit: 500 }).success, false);
  assert.equal(lessonQuerySchema.safeParse({ levelId: 1, subjectId: 1, limit: 500 }).success, false);
});

test('cleanText removes control characters and trims', () => {
  assert.equal(cleanText('  نص\u0000\u0007 سليم  '), 'نص سليم');
  assert.equal(cleanText(null), '');
  assert.equal(cleanText(undefined), '');
  assert.equal(cleanText('سطر\nجديد'), 'سطر\nجديد');
});

test('parsePlanDate returns UTC midnight', () => {
  const date = parsePlanDate('2026-10-25');
  assert.equal(date.toISOString(), '2026-10-25T00:00:00.000Z');
  assert.throws(() => parsePlanDate('not-a-date'));
});
