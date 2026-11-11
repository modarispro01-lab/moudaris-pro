import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import {
  buildManualPhases,
  buildPhasesFromLesson,
  PHASE_KEYS,
  type PhaseKey,
} from '@/lib/pedagogy/explicitInstruction';
import {
  cleanText,
  parsePlanDate,
  type CreatePlanInput,
  type LessonQuery,
  type PlanContextInput,
  type PlanListQuery,
  type PreferencesInput,
  type SequenceInput,
  type UpdatePlanInput,
} from '@/lib/validation';

/**
 * Plan service — the single write path for teacher plans.
 *
 * The service is deterministic and database-driven. A plan created from a
 * curriculum lesson always copies the lesson snapshot and its five phases.
 * A manual plan starts with empty, clearly labelled phases and never invents
 * curriculum content.
 */

export const planInclude = {
  level: true,
  subject: true,
  lesson: {
    include: {
      source: true,
      unit: true,
    },
  },
  phases: { orderBy: { order: 'asc' } },
  revisions: { orderBy: { version: 'desc' }, take: 1 },
} satisfies Prisma.DailyPlanInclude;

export const lessonInclude = {
  source: true,
  unit: true,
  phases: { orderBy: { order: 'asc' } },
  level: true,
  subject: true,
} satisfies Prisma.LessonInclude;

export type PlanWithRelations = Prisma.DailyPlanGetPayload<{ include: typeof planInclude }>;
export type LessonWithRelations = Prisma.LessonGetPayload<{ include: typeof lessonInclude }>;

export type SourceDto = {
  id: string;
  title: string;
  publisher: string | null;
  url: string | null;
  provenance: string;
  verificationStatus: string;
  checksum: string | null;
};

export type LessonDto = {
  id: string;
  levelId: number;
  subjectId: number;
  lessonNumber: number;
  title: string;
  objective: string | null;
  competency: string | null;
  prerequisites: string | null;
  materials: string | null;
  pageRef: string | null;
  pathway: string;
  durationMinutes: number;
  verificationStatus: string;
  origin: string;
  isActive: boolean;
  level: { id: number; name: string };
  subject: { id: number; name: string };
  unit: { id: string; title: string; periodNumber: number } | null;
  source: SourceDto | null;
  phases: PhaseDto[];
};

export type PhaseDto = {
  id?: string;
  phase: string;
  titleAr: string;
  teacherActivity: string;
  learnerActivity: string;
  durationMinutes: number;
  order: number;
  origin?: string;
  notes?: string | null;
  isModified?: boolean;
};

export type PlanDto = {
  id: string;
  academicYear: string;
  regionName: string | null;
  directorateName: string | null;
  schoolName: string | null;
  teacherName: string | null;
  levelId: number;
  subjectId: number;
  lessonId: string | null;
  pathway: string | null;
  weekNumber: number | null;
  sessionNumber: number | null;
  lessonNumber: number | null;
  planDate: string;
  durationMinutes: number;
  title: string;
  objective: string | null;
  competency: string | null;
  prerequisites: string | null;
  materials: string | null;
  assessment: string | null;
  remediation: string | null;
  notes: string | null;
  template: string;
  status: string;
  contentOrigin: string;
  sourceSnapshot: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  version: number;
  level: { id: number; name: string };
  subject: { id: number; name: string };
  lesson: {
    id: string;
    title: string;
    lessonNumber: number;
    pathway: string;
    pageRef: string | null;
    verificationStatus: string;
    origin: string;
    source: SourceDto | null;
    unit: { id: string; title: string; periodNumber: number } | null;
  } | null;
  phases: PhaseDto[];
};

export function serializeSource(
  source: { id: string; title: string; publisher: string | null; url: string | null; provenance: string; verificationStatus: string; checksum: string | null } | null,
): SourceDto | null {
  if (!source) return null;
  return {
    id: source.id,
    title: source.title,
    publisher: source.publisher,
    url: source.url,
    provenance: source.provenance,
    verificationStatus: source.verificationStatus,
    checksum: source.checksum,
  };
}

export function serializeLesson(lesson: LessonWithRelations): LessonDto {
  return {
    id: lesson.id,
    levelId: lesson.levelId,
    subjectId: lesson.subjectId,
    lessonNumber: lesson.lessonNumber,
    title: lesson.title,
    objective: lesson.objective,
    competency: lesson.competency,
    prerequisites: lesson.prerequisites,
    materials: lesson.materials,
    pageRef: lesson.pageRef,
    pathway: lesson.pathway,
    durationMinutes: lesson.durationMinutes,
    verificationStatus: lesson.verificationStatus,
    origin: lesson.origin,
    isActive: lesson.isActive,
    level: { id: lesson.level.id, name: lesson.level.name },
    subject: { id: lesson.subject.id, name: lesson.subject.name },
    unit: lesson.unit
      ? { id: lesson.unit.id, title: lesson.unit.title, periodNumber: lesson.unit.periodNumber }
      : null,
    source: serializeSource(lesson.source),
    phases: lesson.phases.map((phase) => ({
      id: phase.id,
      phase: phase.phase,
      titleAr: phase.titleAr,
      teacherActivity: phase.teacherActivity,
      learnerActivity: phase.learnerActivity,
      durationMinutes: phase.durationMinutes,
      order: phase.order,
      origin: phase.origin,
      notes: phase.notes,
    })),
  };
}

export function serializePlan(plan: PlanWithRelations): PlanDto {
  let snapshot: Record<string, unknown> | null = null;
  if (plan.sourceSnapshot) {
    try {
      snapshot = JSON.parse(plan.sourceSnapshot) as Record<string, unknown>;
    } catch {
      snapshot = { parseError: true };
    }
  }

  return {
    id: plan.id,
    academicYear: plan.academicYear,
    regionName: plan.regionName,
    directorateName: plan.directorateName,
    schoolName: plan.schoolName,
    teacherName: plan.teacherName,
    levelId: plan.levelId,
    subjectId: plan.subjectId,
    lessonId: plan.lessonId,
    pathway: plan.pathway,
    weekNumber: plan.weekNumber,
    sessionNumber: plan.sessionNumber,
    lessonNumber: plan.lessonNumber,
    planDate: plan.planDate.toISOString().slice(0, 10),
    durationMinutes: plan.durationMinutes,
    title: plan.title,
    objective: plan.objective,
    competency: plan.competency,
    prerequisites: plan.prerequisites,
    materials: plan.materials,
    assessment: plan.assessment,
    remediation: plan.remediation,
    notes: plan.notes,
    template: plan.template,
    status: plan.status,
    contentOrigin: plan.contentOrigin,
    sourceSnapshot: snapshot,
    createdAt: plan.createdAt.toISOString(),
    updatedAt: plan.updatedAt.toISOString(),
    version: plan.revisions[0]?.version ?? 1,
    level: { id: plan.level.id, name: plan.level.name },
    subject: { id: plan.subject.id, name: plan.subject.name },
    lesson: plan.lesson
      ? {
          id: plan.lesson.id,
          title: plan.lesson.title,
          lessonNumber: plan.lesson.lessonNumber,
          pathway: plan.lesson.pathway,
          pageRef: plan.lesson.pageRef,
          verificationStatus: plan.lesson.verificationStatus,
          origin: plan.lesson.origin,
          source: serializeSource(plan.lesson.source),
          unit: plan.lesson.unit
            ? {
                id: plan.lesson.unit.id,
                title: plan.lesson.unit.title,
                periodNumber: plan.lesson.unit.periodNumber,
              }
            : null,
        }
      : null,
    phases: plan.phases.map((phase) => ({
      id: phase.id,
      phase: phase.phase,
      titleAr: phase.titleAr,
      teacherActivity: phase.teacherActivity,
      learnerActivity: phase.learnerActivity,
      durationMinutes: phase.durationMinutes,
      order: phase.order,
      origin: phase.source,
      notes: phase.notes,
      isModified: phase.isModified,
    })),
  };
}

function snapshotFor(plan: PlanWithRelations): string {
  return JSON.stringify({
    capturedAt: new Date().toISOString(),
    planId: plan.id,
    contentOrigin: plan.contentOrigin,
    title: plan.title,
    lesson: plan.lesson
      ? {
          id: plan.lesson.id,
          title: plan.lesson.title,
          lessonNumber: plan.lesson.lessonNumber,
          pathway: plan.lesson.pathway,
          pageRef: plan.lesson.pageRef,
          verificationStatus: plan.lesson.verificationStatus,
          origin: plan.lesson.origin,
          unit: plan.lesson.unit?.title ?? null,
        }
      : null,
    source: plan.lesson?.source
      ? {
          id: plan.lesson.source.id,
          title: plan.lesson.source.title,
          publisher: plan.lesson.source.publisher,
          url: plan.lesson.source.url,
          provenance: plan.lesson.source.provenance,
          verificationStatus: plan.lesson.source.verificationStatus,
          checksum: plan.lesson.source.checksum,
        }
      : null,
    phases: plan.phases.map((phase) => ({
      phase: phase.phase,
      titleAr: phase.titleAr,
      durationMinutes: phase.durationMinutes,
      order: phase.order,
      source: phase.source,
    })),
  });
}

async function touchTeacherProfile(deviceId: string, context: PlanContextInput): Promise<string> {
  const profile = await prisma.teacherProfile.upsert({
    where: { deviceId },
    update: {
      fullName: cleanText(context.teacherName) || null,
      schoolName: cleanText(context.schoolName) || null,
      regionName: cleanText(context.regionName) || null,
      directorateName: cleanText(context.directorateName) || null,
      academicYear: cleanText(context.academicYear) || null,
      defaultTemplate: context.template,
      defaultDuration: context.durationMinutes,
    },
    create: {
      deviceId,
      fullName: cleanText(context.teacherName) || null,
      schoolName: cleanText(context.schoolName) || null,
      regionName: cleanText(context.regionName) || null,
      directorateName: cleanText(context.directorateName) || null,
      academicYear: cleanText(context.academicYear) || null,
      defaultTemplate: context.template,
      defaultDuration: context.durationMinutes,
    },
  });
  return profile.id;
}

export async function getCatalog(deviceId: string | null) {
  const [levels, subjects, academicYears, lessonCounts, lessonPathways, sources, preferences, planCount] =
    await Promise.all([
      prisma.level.findMany({ orderBy: { id: 'asc' } }),
      prisma.subject.findMany({ orderBy: { id: 'asc' } }),
      prisma.academicYear.findMany({ orderBy: { label: 'desc' } }),
      prisma.lesson.groupBy({
        by: ['levelId', 'subjectId'],
        where: { isActive: true },
        _count: { _all: true },
      }),
      prisma.lesson.findMany({
        where: { isActive: true },
        select: { levelId: true, subjectId: true, pathway: true },
        distinct: ['levelId', 'subjectId', 'pathway'],
        orderBy: { pathway: 'asc' },
      }),
      prisma.lessonSource.findMany({
        orderBy: { title: 'asc' },
        select: {
          id: true,
          title: true,
          publisher: true,
          url: true,
          provenance: true,
          verificationStatus: true,
          checksum: true,
          retrievedAt: true,
          _count: { select: { lessons: true } },
        },
      }),
      deviceId
        ? prisma.teacherProfile.findUnique({ where: { deviceId } })
        : Promise.resolve(null),
      deviceId ? prisma.dailyPlan.count({ where: { deviceId } }) : Promise.resolve(0),
    ]);

  return {
    levels,
    subjects,
    academicYears,
    counts: lessonCounts.map((row) => ({
      levelId: row.levelId,
      subjectId: row.subjectId,
      count: row._count._all,
    })),
    pathways: lessonPathways,
    sources: sources.map((source) => ({
      ...source,
      lessonCount: source._count.lessons,
      retrievedAt: source.retrievedAt?.toISOString() ?? null,
      _count: undefined,
    })),
    preferences: preferences
      ? {
          fullName: preferences.fullName,
          schoolName: preferences.schoolName,
          regionName: preferences.regionName,
          directorateName: preferences.directorateName,
          academicYear: preferences.academicYear,
          defaultTemplate: preferences.defaultTemplate,
          defaultDuration: preferences.defaultDuration,
        }
      : null,
    planCount,
    lessonCount: lessonCounts.reduce((total, row) => total + row._count._all, 0),
  };
}

export async function listLessons(query: LessonQuery) {
  const where: Prisma.LessonWhereInput = {
    levelId: query.levelId,
    subjectId: query.subjectId,
    isActive: true,
    ...(query.pathway ? { pathway: query.pathway } : {}),
    ...(query.q
      ? {
          OR: [
            { title: { contains: query.q } },
            { objective: { contains: query.q } },
            { competency: { contains: query.q } },
            { materials: { contains: query.q } },
          ],
        }
      : {}),
  };

  const [lessons, total, pathways, availableForLevel, availableForSubject] = await Promise.all([
    prisma.lesson.findMany({
      where,
      include: lessonInclude,
      orderBy: [{ pathway: 'asc' }, { lessonNumber: 'asc' }],
      take: query.limit,
    }),
    prisma.lesson.count({ where }),
    prisma.lesson.findMany({
      where: { levelId: query.levelId, subjectId: query.subjectId, isActive: true },
      select: { pathway: true },
      distinct: ['pathway'],
      orderBy: { pathway: 'asc' },
    }),
    prisma.lesson.groupBy({
      by: ['subjectId'],
      where: { levelId: query.levelId, isActive: true },
      _count: { _all: true },
    }),
    prisma.lesson.groupBy({
      by: ['levelId'],
      where: { subjectId: query.subjectId, isActive: true },
      _count: { _all: true },
    }),
  ]);

  const level = await prisma.level.findUnique({ where: { id: query.levelId } });
  const subject = await prisma.subject.findUnique({ where: { id: query.subjectId } });

  return {
    lessons: lessons.map(serializeLesson),
    total,
    pathways: pathways.map((row) => row.pathway).filter(Boolean),
    available: lessons.length > 0,
    level,
    subject,
    alternatives: {
      byLevel: availableForLevel.map((row) => ({ subjectId: row.subjectId, count: row._count._all })),
      bySubject: availableForSubject.map((row) => ({ levelId: row.levelId, count: row._count._all })),
    },
    message:
      lessons.length === 0
        ? `لا توجد دروس محمّلة بعد للمستوى «${level?.name ?? query.levelId}» ومادة «${subject?.name ?? query.subjectId}». لن نخترع محتوى غير موجود: يمكنك إنشاء مذكرة يدوية قابلة للتحرير، أو اختيار تركيبة أخرى متاحة.`
        : null,
  };
}

function phasesFromInput(input: CreatePlanInput): PhaseDto[] {
  if (input.phases?.length) {
    return input.phases
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((phase) => ({
        phase: phase.phase,
        titleAr: cleanText(phase.titleAr),
        teacherActivity: cleanText(phase.teacherActivity),
        learnerActivity: cleanText(phase.learnerActivity),
        durationMinutes: phase.durationMinutes,
        order: phase.order,
        origin: 'MANUAL',
        notes: cleanText(phase.notes),
      }));
  }
  return [];
}

function generatedPhases(
  lesson: LessonWithRelations | null,
  input: CreatePlanInput,
): PhaseDto[] {
  const provided = phasesFromInput(input);
  if (provided.length) return provided;

  if (lesson) {
    if (lesson.phases.length) {
      return lesson.phases.map((phase) => ({
        phase: phase.phase,
        titleAr: phase.titleAr,
        teacherActivity: phase.teacherActivity,
        learnerActivity: phase.learnerActivity,
        durationMinutes: phase.durationMinutes,
        order: phase.order,
        origin: phase.origin,
        notes: phase.notes,
      }));
    }
    return buildPhasesFromLesson(
      {
        title: lesson.title,
        objective: lesson.objective,
        competency: lesson.competency,
        prerequisites: lesson.prerequisites,
        materials: lesson.materials,
        subjectName: lesson.subject.name,
        levelName: lesson.level.name,
        lessonNumber: lesson.lessonNumber,
        durationMinutes: input.context.durationMinutes,
      },
      { totalMinutes: input.context.durationMinutes },
    );
  }

  return buildManualPhases(input.context.durationMinutes);
}

async function assertContext(levelId: number, subjectId: number) {
  const [level, subject] = await Promise.all([
    prisma.level.findUnique({ where: { id: levelId } }),
    prisma.subject.findUnique({ where: { id: subjectId } }),
  ]);
  if (!level) throw new PlanServiceError('المستوى المحدد غير موجود.', 400);
  if (!subject) throw new PlanServiceError('المادة المحددة غير موجودة.', 400);
  return { level, subject };
}

export class PlanServiceError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = 'PlanServiceError';
    this.status = status;
  }
}

export async function createPlan(deviceId: string, input: CreatePlanInput): Promise<PlanDto> {
  const { level, subject } = await assertContext(input.context.levelId, input.context.subjectId);

  let lesson: LessonWithRelations | null = null;
  if (input.mode === 'lesson') {
    lesson = await prisma.lesson.findUnique({
      where: { id: input.lessonId ?? '' },
      include: lessonInclude,
    });
    if (!lesson || !lesson.isActive) {
      throw new PlanServiceError('الدرس المحدد غير موجود أو غير مفعّل. اختر درساً آخر أو أنشئ مذكرة يدوية.', 404);
    }
    if (lesson.levelId !== level.id || lesson.subjectId !== subject.id) {
      throw new PlanServiceError('الدرس المحدد لا يطابق المستوى أو المادة المختارة.', 400);
    }
  }

  const manual = input.mode === 'manual' ? input.manual : null;
  if (input.mode === 'manual' && !manual) {
    throw new PlanServiceError('بطاقة الدرس اليدوية مطلوبة.', 400);
  }

  const title = cleanText(lesson?.title || manual?.title || 'مذكرة بدون عنوان');
  if (title.length < 3) throw new PlanServiceError('عنوان المذكرة قصير جداً.', 400);

  const phases = generatedPhases(lesson, input);
  if (!phases.length) throw new PlanServiceError('لم تُنتج أي مرحلة. أضف مراحل يدوية.', 400);

  const teacherProfileId = await touchTeacherProfile(deviceId, input.context);
  const planDate = parsePlanDate(input.context.planDate);

  const plan = await prisma.$transaction(async (tx) => {
    const created = await tx.dailyPlan.create({
      data: {
        deviceId,
        teacherProfileId,
        academicYear: cleanText(input.context.academicYear),
        regionName: cleanText(input.context.regionName) || null,
        directorateName: cleanText(input.context.directorateName) || null,
        schoolName: cleanText(input.context.schoolName) || null,
        teacherName: cleanText(input.context.teacherName) || null,
        levelId: level.id,
        subjectId: subject.id,
        lessonId: lesson?.id ?? null,
        pathway: cleanText(input.context.pathway) || lesson?.pathway || null,
        weekNumber: input.context.weekNumber ?? null,
        sessionNumber: input.context.sessionNumber ?? null,
        lessonNumber: lesson?.lessonNumber ?? manual?.lessonNumber ?? null,
        planDate,
        durationMinutes: input.context.durationMinutes,
        title,
        objective: cleanText(lesson?.objective || manual?.objective) || null,
        competency: cleanText(lesson?.competency || manual?.competency) || null,
        prerequisites: cleanText(lesson?.prerequisites || manual?.prerequisites) || null,
        materials: cleanText(lesson?.materials || manual?.materials) || null,
        assessment: cleanText(manual?.assessment) || null,
        remediation: cleanText(manual?.remediation) || null,
        notes: cleanText(input.context.notes) || null,
        template: input.context.template,
        status: input.status,
        contentOrigin: lesson ? 'SOURCE' : 'MANUAL',
        phases: {
          create: phases.map((phase) => ({
            phase: phase.phase,
            titleAr: phase.titleAr,
            teacherActivity: phase.teacherActivity,
            learnerActivity: phase.learnerActivity,
            durationMinutes: phase.durationMinutes,
            order: phase.order,
            source: lesson ? phase.origin || 'SOURCE' : 'MANUAL',
            isModified: false,
            notes: phase.notes ?? null,
          })),
        },
      },
      include: planInclude,
    });

    const snapshot = snapshotFor(created);
    await tx.dailyPlan.update({
      where: { id: created.id },
      data: { sourceSnapshot: snapshot },
    });
    await tx.planRevision.create({
      data: {
        planId: created.id,
        version: 1,
        snapshot,
        changeNote: 'إنشاء المذكرة',
      },
    });

    return tx.dailyPlan.findUniqueOrThrow({
      where: { id: created.id },
      include: planInclude,
    });
  });

  return serializePlan(plan);
}

export async function listPlans(deviceId: string, query: PlanListQuery) {
  const where: Prisma.DailyPlanWhereInput = {
    deviceId,
    ...(query.status ? { status: query.status } : {}),
    ...(query.levelId ? { levelId: query.levelId } : {}),
    ...(query.subjectId ? { subjectId: query.subjectId } : {}),
    ...(query.from || query.to
      ? {
          planDate: {
            ...(query.from ? { gte: parsePlanDate(query.from) } : {}),
            ...(query.to ? { lte: parsePlanDate(query.to) } : {}),
          },
        }
      : {}),
    ...(query.q
      ? {
          OR: [
            { title: { contains: query.q } },
            { objective: { contains: query.q } },
            { schoolName: { contains: query.q } },
            { teacherName: { contains: query.q } },
          ],
        }
      : {}),
  };

  const [plans, total] = await Promise.all([
    prisma.dailyPlan.findMany({
      where,
      include: planInclude,
      orderBy: [{ planDate: 'desc' }, { createdAt: 'desc' }],
      take: query.limit,
    }),
    prisma.dailyPlan.count({ where }),
  ]);

  return { plans: plans.map(serializePlan), total };
}

export async function getPlanForDevice(id: string, deviceId: string): Promise<PlanDto | null> {
  const plan = await prisma.dailyPlan.findFirst({
    where: { id, deviceId },
    include: planInclude,
  });
  return plan ? serializePlan(plan) : null;
}

export async function getPlanById(id: string): Promise<PlanDto | null> {
  const plan = await prisma.dailyPlan.findUnique({ where: { id }, include: planInclude });
  return plan ? serializePlan(plan) : null;
}

export async function updatePlan(
  id: string,
  deviceId: string,
  input: UpdatePlanInput,
): Promise<PlanDto> {
  const existing = await prisma.dailyPlan.findFirst({
    where: { id, deviceId },
    include: planInclude,
  });
  if (!existing) throw new PlanServiceError('المذكرة غير موجودة.', 404);

  if (input.context) {
    const { level, subject } = await assertContext(input.context.levelId, input.context.subjectId);
    if (existing.lessonId) {
      const lesson = await prisma.lesson.findUnique({ where: { id: existing.lessonId } });
      if (!lesson || lesson.levelId !== level.id || lesson.subjectId !== subject.id) {
        throw new PlanServiceError('لا يمكن تغيير المستوى أو المادة لمذكرة مرتبطة بدرس من المقرر.', 400);
      }
    }
  }

  const nextVersion = (existing.revisions[0]?.version ?? 0) + 1;

  const plan = await prisma.$transaction(async (tx) => {
    if (input.phases) {
      await tx.dailyPlanPhase.deleteMany({ where: { planId: id } });
    }

    const updated = await tx.dailyPlan.update({
      where: { id },
      data: {
        ...(input.context
          ? {
              academicYear: cleanText(input.context.academicYear),
              regionName: cleanText(input.context.regionName) || null,
              directorateName: cleanText(input.context.directorateName) || null,
              schoolName: cleanText(input.context.schoolName) || null,
              teacherName: cleanText(input.context.teacherName) || null,
              levelId: input.context.levelId,
              subjectId: input.context.subjectId,
              pathway: cleanText(input.context.pathway) || null,
              weekNumber: input.context.weekNumber ?? null,
              sessionNumber: input.context.sessionNumber ?? null,
              planDate: parsePlanDate(input.context.planDate),
              durationMinutes: input.context.durationMinutes,
              template: input.context.template,
              notes: cleanText(input.context.notes) || null,
            }
          : {}),
        ...(input.title !== undefined ? { title: cleanText(input.title) } : {}),
        ...(input.objective !== undefined ? { objective: cleanText(input.objective) || null } : {}),
        ...(input.competency !== undefined ? { competency: cleanText(input.competency) || null } : {}),
        ...(input.prerequisites !== undefined
          ? { prerequisites: cleanText(input.prerequisites) || null }
          : {}),
        ...(input.materials !== undefined ? { materials: cleanText(input.materials) || null } : {}),
        ...(input.assessment !== undefined ? { assessment: cleanText(input.assessment) || null } : {}),
        ...(input.remediation !== undefined ? { remediation: cleanText(input.remediation) || null } : {}),
        ...(input.notes !== undefined ? { notes: cleanText(input.notes) || null } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.phases
          ? {
              phases: {
                create: input.phases
                  .slice()
                  .sort((a, b) => a.order - b.order)
                  .map((phase) => ({
                    phase: phase.phase,
                    titleAr: cleanText(phase.titleAr),
                    teacherActivity: cleanText(phase.teacherActivity),
                    learnerActivity: cleanText(phase.learnerActivity),
                    durationMinutes: phase.durationMinutes,
                    order: phase.order,
                    source: existing.contentOrigin,
                    isModified: true,
                    notes: cleanText(phase.notes) || null,
                  })),
              },
            }
          : {}),
      },
      include: planInclude,
    });

    await tx.planRevision.create({
      data: {
        planId: id,
        version: nextVersion,
        snapshot: snapshotFor(updated),
        changeNote: cleanText(input.changeNote) || 'تحديث المذكرة',
      },
    });

    return tx.dailyPlan.findUniqueOrThrow({ where: { id }, include: planInclude });
  });

  return serializePlan(plan);
}

export async function duplicatePlan(id: string, deviceId: string): Promise<PlanDto> {
  const source = await prisma.dailyPlan.findFirst({
    where: { id, deviceId },
    include: planInclude,
  });
  if (!source) throw new PlanServiceError('المذكرة غير موجودة.', 404);

  const plan = await prisma.$transaction(async (tx) => {
    const created = await tx.dailyPlan.create({
      data: {
        deviceId,
        teacherProfileId: source.teacherProfileId,
        academicYear: source.academicYear,
        regionName: source.regionName,
        directorateName: source.directorateName,
        schoolName: source.schoolName,
        teacherName: source.teacherName,
        levelId: source.levelId,
        subjectId: source.subjectId,
        lessonId: source.lessonId,
        pathway: source.pathway,
        weekNumber: source.weekNumber,
        sessionNumber: source.sessionNumber,
        lessonNumber: source.lessonNumber,
        planDate: source.planDate,
        durationMinutes: source.durationMinutes,
        title: `${source.title} (نسخة)`,
        objective: source.objective,
        competency: source.competency,
        prerequisites: source.prerequisites,
        materials: source.materials,
        assessment: source.assessment,
        remediation: source.remediation,
        notes: source.notes,
        template: source.template,
        status: 'DRAFT',
        sourceSnapshot: source.sourceSnapshot,
        contentOrigin: source.contentOrigin,
        phases: {
          create: source.phases.map((phase) => ({
            phase: phase.phase,
            titleAr: phase.titleAr,
            teacherActivity: phase.teacherActivity,
            learnerActivity: phase.learnerActivity,
            durationMinutes: phase.durationMinutes,
            order: phase.order,
            source: phase.source,
            isModified: phase.isModified,
            notes: phase.notes,
          })),
        },
      },
      include: planInclude,
    });

    await tx.planRevision.create({
      data: {
        planId: created.id,
        version: 1,
        snapshot: snapshotFor(created),
        changeNote: `نسخة من المذكرة ${source.id}`,
      },
    });

    return tx.dailyPlan.findUniqueOrThrow({ where: { id: created.id }, include: planInclude });
  });

  return serializePlan(plan);
}

export async function deletePlan(id: string, deviceId: string): Promise<void> {
  const result = await prisma.dailyPlan.deleteMany({ where: { id, deviceId } });
  if (result.count === 0) throw new PlanServiceError('المذكرة غير موجودة.', 404);
}

export async function savePreferences(deviceId: string, input: PreferencesInput) {
  const profile = await prisma.teacherProfile.upsert({
    where: { deviceId },
    update: {
      fullName: cleanText(input.fullName) || null,
      schoolName: cleanText(input.schoolName) || null,
      regionName: cleanText(input.regionName) || null,
      directorateName: cleanText(input.directorateName) || null,
      academicYear: cleanText(input.academicYear) || null,
      defaultTemplate: input.defaultTemplate,
      defaultDuration: input.defaultDuration,
    },
    create: {
      deviceId,
      fullName: cleanText(input.fullName) || null,
      schoolName: cleanText(input.schoolName) || null,
      regionName: cleanText(input.regionName) || null,
      directorateName: cleanText(input.directorateName) || null,
      academicYear: cleanText(input.academicYear) || null,
      defaultTemplate: input.defaultTemplate,
      defaultDuration: input.defaultDuration,
    },
  });

  return {
    fullName: profile.fullName,
    schoolName: profile.schoolName,
    regionName: profile.regionName,
    directorateName: profile.directorateName,
    academicYear: profile.academicYear,
    defaultTemplate: profile.defaultTemplate,
    defaultDuration: profile.defaultDuration,
  };
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

export async function createSequence(deviceId: string, input: SequenceInput) {
  const { level, subject } = await assertContext(input.context.levelId, input.context.subjectId);
  const uniqueIds = Array.from(new Set(input.lessonIds));
  const lessons = await prisma.lesson.findMany({
    where: { id: { in: uniqueIds }, isActive: true },
    include: lessonInclude,
  });

  if (lessons.length !== uniqueIds.length) {
    throw new PlanServiceError('بعض الدروس المختارة غير موجودة أو غير مفعّلة.', 404);
  }

  for (const lesson of lessons) {
    if (lesson.levelId !== level.id || lesson.subjectId !== subject.id) {
      throw new PlanServiceError('كل دروس السلسلة يجب أن تنتمي إلى نفس المستوى والمادة.', 400);
    }
  }

  const byId = new Map(lessons.map((lesson) => [lesson.id, lesson]));
  const ordered = uniqueIds.map((id) => byId.get(id)!).filter(Boolean);
  const start = parsePlanDate(input.startDate);
  const teacherProfileId = await touchTeacherProfile(deviceId, input.context);

  const created: PlanDto[] = [];
  for (let index = 0; index < ordered.length; index++) {
    const lesson = ordered[index];
    const date = input.sameDay ? start : addDays(start, index * input.spacingDays);
    const weekNumber = input.weekStart + Math.floor(index / 5);
    const planInput: CreatePlanInput = {
      mode: 'lesson',
      lessonId: lesson.id,
      context: {
        ...input.context,
        weekNumber,
        sessionNumber: input.sessionStart + index,
        planDate: date.toISOString().slice(0, 10),
        pathway: input.context.pathway || lesson.pathway,
      },
      status: input.status,
    };

    const phases = generatedPhases(lesson, planInput);
    const planDate = parsePlanDate(planInput.context.planDate);
    const plan = await prisma.$transaction(async (tx) => {
      const row = await tx.dailyPlan.create({
        data: {
          deviceId,
          teacherProfileId,
          academicYear: cleanText(planInput.context.academicYear),
          regionName: cleanText(planInput.context.regionName) || null,
          directorateName: cleanText(planInput.context.directorateName) || null,
          schoolName: cleanText(planInput.context.schoolName) || null,
          teacherName: cleanText(planInput.context.teacherName) || null,
          levelId: level.id,
          subjectId: subject.id,
          lessonId: lesson.id,
          pathway: planInput.context.pathway || lesson.pathway,
          weekNumber,
          sessionNumber: planInput.context.sessionNumber,
          lessonNumber: lesson.lessonNumber,
          planDate,
          durationMinutes: planInput.context.durationMinutes,
          title: lesson.title,
          objective: lesson.objective,
          competency: lesson.competency,
          prerequisites: lesson.prerequisites,
          materials: lesson.materials,
          notes: cleanText(planInput.context.notes) || null,
          template: planInput.context.template,
          status: input.status,
          contentOrigin: 'SOURCE',
          phases: {
            create: phases.map((phase) => ({
              phase: phase.phase,
              titleAr: phase.titleAr,
              teacherActivity: phase.teacherActivity,
              learnerActivity: phase.learnerActivity,
              durationMinutes: phase.durationMinutes,
              order: phase.order,
              source: phase.origin || 'SOURCE',
              isModified: false,
              notes: phase.notes ?? null,
            })),
          },
        },
        include: planInclude,
      });
      const snapshot = snapshotFor(row);
      await tx.dailyPlan.update({
        where: { id: row.id },
        data: { sourceSnapshot: snapshot },
      });
      await tx.planRevision.create({
        data: {
          planId: row.id,
          version: 1,
          snapshot,
          changeNote: `ضمن سلسلة من ${ordered.length} حصص`,
        },
      });
      return tx.dailyPlan.findUniqueOrThrow({ where: { id: row.id }, include: planInclude });
    });

    created.push(serializePlan(plan));
  }

  return created;
}

/** Ensures the canonical five Explicit Instruction phases are present. */
export function isCompletePhaseSet(phases: Array<{ phase: string }>): boolean {
  const keys = new Set(phases.map((phase) => phase.phase));
  return PHASE_KEYS.every((key: PhaseKey) => keys.has(key));
}
