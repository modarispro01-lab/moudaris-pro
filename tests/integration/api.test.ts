import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test, { after } from 'node:test';
import { prisma } from '@/lib/prisma';
import {
  createPlan,
  createSequence,
  deletePlan,
  duplicatePlan,
  getCatalog,
  getPlanForDevice,
  isCompletePhaseSet,
  listLessons,
  listPlans,
  PlanServiceError,
  savePreferences,
  updatePlan,
} from '@/lib/plans';
import { planContextSchema, type PlanContextInput } from '@/lib/validation';
import type { PhaseKey } from '@/lib/pedagogy/explicitInstruction';

const devices = new Set<string>();

function newDevice(): string {
  const id = crypto.randomUUID();
  devices.add(id);
  return id;
}

function manual(title: string) {
  return {
    title,
    objective: '',
    competency: '',
    prerequisites: '',
    materials: '',
    assessment: '',
    remediation: '',
    lessonNumber: null,
  };
}

function context(levelId: number, subjectId: number): PlanContextInput {
  return planContextSchema.parse({
    academicYear: '2026/2027',
    regionName: 'الرباط',
    directorateName: 'الرباط',
    schoolName: 'مدرسة النهضة',
    teacherName: 'أستاذة اختبار',
    levelId,
    subjectId,
    pathway: 'المسار الواحد',
    weekNumber: 4,
    sessionNumber: 2,
    planDate: '2026-10-25',
    durationMinutes: 60,
    template: 'formal',
    notes: 'مذكرة اختبار تكاملي.',
  });
}

after(async () => {
  if (devices.size) {
    await prisma.dailyPlan.deleteMany({ where: { deviceId: { in: [...devices] } } });
    await prisma.teacherProfile.deleteMany({ where: { deviceId: { in: [...devices] } } });
  }
  await prisma.$disconnect();
});

test('catalog exposes the seeded curriculum and source provenance', async () => {
  const device = newDevice();
  const catalog = await getCatalog(device);
  assert.ok(catalog.levels.length >= 6);
  assert.ok(catalog.subjects.length >= 3);
  assert.ok(catalog.lessonCount >= 600);
  assert.ok(catalog.sources.length >= 1);
  assert.ok(catalog.sources.every((source) => source.verificationStatus !== 'VERIFIED'));
  assert.equal(catalog.planCount, 0);
  assert.equal(catalog.preferences, null);
});

test('manual plans are editable, never fabricate activities, and are revisioned', async () => {
  const device = newDevice();
  const catalog = await getCatalog(device);
  const level = catalog.levels[0];
  const subject = catalog.subjects[0];

  const created = await createPlan(device, {
    mode: 'manual',
    context: context(level.id, subject.id),
    manual: {
      ...manual('درس يدوي حول التنظيم'),
      objective: 'أن ينظم المتعلم أفكاره في فقرة.',
    },
    status: 'DRAFT',
  });

  assert.equal(created.contentOrigin, 'MANUAL');
  assert.equal(created.lessonId, null);
  assert.equal(created.phases.length, 5);
  assert.equal(isCompletePhaseSet(created.phases), true);
  assert.equal(
    created.phases.reduce((sum, phase) => sum + phase.durationMinutes, 0),
    60,
  );
  assert.ok(created.phases.every((phase) => phase.teacherActivity === ''));
  assert.ok(created.phases.every((phase) => phase.learnerActivity === ''));
  assert.equal(created.version, 1);

  const revision = await prisma.planRevision.findFirst({
    where: { planId: created.id },
    orderBy: { version: 'desc' },
  });
  assert.equal(revision?.version, 1);
  const snapshot = JSON.parse(revision?.snapshot ?? '{}');
  assert.equal(snapshot.contentOrigin, 'MANUAL');
  assert.equal(snapshot.phases.length, 5);

  const updated = await updatePlan(created.id, device, {
    title: 'درس يدوي حول التنظيم — نسخة محررة',
    objective: 'أن ينظم المتعلم أفكاره في فقرة مترابطة.',
    phases: created.phases.map((phase, index) => ({
      phase: phase.phase as PhaseKey,
      titleAr: phase.titleAr,
      teacherActivity: index === 0 ? 'مراجعة بنية الفقرة.' : phase.teacherActivity,
      learnerActivity: index === 0 ? 'يستحضر المتعلم خصائص الفقرة.' : phase.learnerActivity,
      durationMinutes: phase.durationMinutes,
      order: phase.order,
      notes: phase.notes ?? null,
    })),
    status: 'VALIDATED',
    changeNote: 'تحرير المرحلة الأولى',
  });

  assert.equal(updated.version, 2);
  assert.equal(updated.status, 'VALIDATED');
  assert.equal(updated.phases[0].teacherActivity, 'مراجعة بنية الفقرة.');
  assert.equal(updated.phases[0].isModified, true);

  const revisions = await prisma.planRevision.count({ where: { planId: created.id } });
  assert.equal(revisions, 2);

  const duplicate = await duplicatePlan(created.id, device);
  assert.notEqual(duplicate.id, created.id);
  assert.equal(duplicate.status, 'DRAFT');
  assert.equal(duplicate.version, 1);
  assert.match(duplicate.title, /نسخة/);
  assert.equal(duplicate.phases.length, 5);

  await deletePlan(created.id, device);
  assert.equal(await getPlanForDevice(created.id, device), null);
  assert.ok(await getPlanForDevice(duplicate.id, device));
});

test('lesson plans copy the source snapshot and the five explicit phases', async () => {
  const device = newDevice();
  const lesson = await prisma.lesson.findFirst({
    where: { isActive: true, phases: { some: {} } },
    include: { phases: { orderBy: { order: 'asc' } }, level: true, subject: true },
    orderBy: { lessonNumber: 'asc' },
  });
  assert.ok(lesson);

  const created = await createPlan(device, {
    mode: 'lesson',
    lessonId: lesson.id,
    context: {
      ...context(lesson.levelId, lesson.subjectId),
      pathway: lesson.pathway,
      weekNumber: 4,
      sessionNumber: 2,
    },
    status: 'DRAFT',
  });

  assert.equal(created.contentOrigin, 'SOURCE');
  assert.equal(created.lessonId, lesson.id);
  assert.equal(created.title, lesson.title);
  assert.equal(created.objective, lesson.objective);
  assert.equal(created.phases.length, lesson.phases.length);
  assert.deepEqual(
    created.phases.map((phase) => phase.phase),
    lesson.phases.map((phase) => phase.phase),
  );
  assert.equal(created.lesson?.verificationStatus, lesson.verificationStatus);
  assert.equal(created.lesson?.source?.verificationStatus !== 'VERIFIED', true);
  assert.equal(created.sourceSnapshot?.contentOrigin, 'SOURCE');

  const catalog = await getCatalog(device);
  assert.equal(catalog.planCount, 1);
});

test('plans are isolated by anonymous device identity', async () => {
  const owner = newDevice();
  const stranger = newDevice();
  const catalog = await getCatalog(owner);
  const created = await createPlan(owner, {
    mode: 'manual',
    context: context(catalog.levels[0].id, catalog.subjects[0].id),
    manual: manual('مذكرة خاصة بالجهاز الأول'),
    status: 'DRAFT',
  });

  assert.equal(await getPlanForDevice(created.id, stranger), null);
  assert.equal((await listPlans(stranger, { q: '', limit: 50 })).total, 0);

  await assert.rejects(
    updatePlan(created.id, stranger, { title: 'محاولة تعديل غير مصرح' }),
    (error: unknown) => {
      assert.ok(error instanceof PlanServiceError);
      assert.equal(error.status, 404);
      return true;
    },
  );
  await assert.rejects(deletePlan(created.id, stranger), PlanServiceError);
  assert.ok(await getPlanForDevice(created.id, owner));
});

test('sequence generation spaces sessions and preserves lesson content', async () => {
  const device = newDevice();
  const group = await prisma.lesson.groupBy({
    by: ['levelId', 'subjectId'],
    where: { isActive: true },
    _count: { _all: true },
  });
  const candidate = group.find((row) => row._count._all >= 2);
  assert.ok(candidate);
  const lessons = await prisma.lesson.findMany({
    where: { levelId: candidate.levelId, subjectId: candidate.subjectId, isActive: true },
    orderBy: [{ pathway: 'asc' }, { lessonNumber: 'asc' }],
    take: 2,
  });
  assert.equal(lessons.length, 2);

  const created = await createSequence(device, {
    context: {
      ...context(candidate.levelId, candidate.subjectId),
      weekNumber: 7,
      sessionNumber: 3,
      planDate: '2026-11-01',
    },
    lessonIds: [lessons[0].id, lessons[1].id],
    startDate: '2026-11-01',
    spacingDays: 2,
    sameDay: false,
    sessionStart: 3,
    weekStart: 7,
    status: 'DRAFT',
  });

  assert.equal(created.length, 2);
  assert.deepEqual(
    created.map((plan) => plan.planDate),
    ['2026-11-01', '2026-11-03'],
  );
  assert.deepEqual(
    created.map((plan) => plan.sessionNumber),
    [3, 4],
  );
  assert.deepEqual(
    created.map((plan) => plan.weekNumber),
    [7, 7],
  );
  assert.deepEqual(
    created.map((plan) => plan.lessonId),
    [lessons[0].id, lessons[1].id],
  );
  assert.ok(created.every((plan) => plan.contentOrigin === 'SOURCE'));
  assert.ok(created.every((plan) => plan.phases.length >= 5));
  assert.ok(created.every((plan) => plan.version === 1));
});

test('missing curriculum combinations return an explicit message and alternatives', async () => {
  const levels = await prisma.level.findMany({ orderBy: { id: 'asc' } });
  const subjects = await prisma.subject.findMany({ orderBy: { id: 'asc' } });
  const counts = await prisma.lesson.groupBy({
    by: ['levelId', 'subjectId'],
    where: { isActive: true },
    _count: { _all: true },
  });
  const available = new Set(counts.map((row) => `${row.levelId}:${row.subjectId}`));
  let gap: { levelId: number; subjectId: number } | null = null;
  for (const level of levels) {
    for (const subject of subjects) {
      if (!available.has(`${level.id}:${subject.id}`)) {
        gap = { levelId: level.id, subjectId: subject.id };
        break;
      }
    }
    if (gap) break;
  }

  if (!gap) {
    // The seeded demo data covers every combination; the guard is still tested
    // through a non-existent subject id.
    const result = await listLessons({
      levelId: levels[0].id,
      subjectId: 999_999,
      pathway: '',
      q: '',
      limit: 100,
    });
    assert.equal(result.available, false);
    assert.ok(result.message && result.message.length > 20);
    return;
  }

  const result = await listLessons({
    levelId: gap.levelId,
    subjectId: gap.subjectId,
    pathway: '',
    q: '',
    limit: 100,
  });
  assert.equal(result.available, false);
  assert.equal(result.lessons.length, 0);
  assert.match(result.message ?? '', /لن نخترع محتوى/);
  assert.ok(result.alternatives.byLevel.length > 0 || result.alternatives.bySubject.length > 0);
});

test('lesson creation rejects mismatched level or subject', async () => {
  const device = newDevice();
  const lesson = await prisma.lesson.findFirst({ where: { isActive: true } });
  assert.ok(lesson);
  const otherLevel = await prisma.level.findFirst({ where: { id: { not: lesson.levelId } } });
  assert.ok(otherLevel);

  await assert.rejects(
    createPlan(device, {
      mode: 'lesson',
      lessonId: lesson.id,
      context: context(otherLevel.id, lesson.subjectId),
      status: 'DRAFT',
    }),
    (error: unknown) => {
      assert.ok(error instanceof PlanServiceError);
      assert.equal(error.status, 400);
      return true;
    },
  );
});

test('plan listing filters by text, status, level, subject and date', async () => {
  const device = newDevice();
  const catalog = await getCatalog(device);
  const level = catalog.levels[0];
  const subject = catalog.subjects[0];
  const created = await createPlan(device, {
    mode: 'manual',
    context: context(level.id, subject.id),
    manual: manual('مذكرة تصفية فريدة'),
    status: 'VALIDATED',
  });

  const byText = await listPlans(device, { q: 'تصفية فريدة', limit: 50 });
  assert.equal(byText.total, 1);
  assert.equal(byText.plans[0].id, created.id);

  const byStatus = await listPlans(device, { q: '', status: 'DRAFT', limit: 50 });
  assert.equal(byStatus.total, 0);
  const byValidated = await listPlans(device, { q: '', status: 'VALIDATED', limit: 50 });
  assert.equal(byValidated.total, 1);

  const byLevel = await listPlans(device, {
    q: '',
    levelId: level.id,
    subjectId: subject.id,
    limit: 50,
  });
  assert.equal(byLevel.total, 1);
  const byOtherLevel = await listPlans(device, {
    q: '',
    levelId: level.id === 1 ? 2 : 1,
    limit: 50,
  });
  assert.equal(byOtherLevel.total, 0);

  const byDate = await listPlans(device, {
    q: '',
    from: '2026-10-25',
    to: '2026-10-25',
    limit: 50,
  });
  assert.equal(byDate.total, 1);
  const outOfRange = await listPlans(device, { q: '', from: '2026-10-26', limit: 50 });
  assert.equal(outOfRange.total, 0);
});

test('teacher preferences persist without creating an account', async () => {
  const device = newDevice();
  const saved = await savePreferences(device, {
    fullName: 'أستاذة التجربة',
    schoolName: 'مدرسة النهضة',
    regionName: 'الرباط',
    directorateName: 'الرباط',
    academicYear: '2026/2027',
    defaultTemplate: 'compact',
    defaultDuration: 45,
  });
  assert.equal(saved.fullName, 'أستاذة التجربة');
  assert.equal(saved.defaultTemplate, 'compact');
  assert.equal(saved.defaultDuration, 45);

  const catalog = await getCatalog(device);
  assert.equal(catalog.preferences?.defaultTemplate, 'compact');
  assert.equal(catalog.preferences?.defaultDuration, 45);
  assert.equal(catalog.preferences?.fullName, 'أستاذة التجربة');

  const updated = await savePreferences(device, {
    fullName: 'أستاذة التجربة المحدثة',
    schoolName: saved.schoolName ?? '',
    regionName: saved.regionName ?? '',
    directorateName: saved.directorateName ?? '',
    academicYear: saved.academicYear ?? '2026/2027',
    defaultTemplate: 'formal',
    defaultDuration: 60,
  });
  assert.equal(updated.fullName, 'أستاذة التجربة المحدثة');
  assert.equal(updated.defaultTemplate, 'formal');
});
