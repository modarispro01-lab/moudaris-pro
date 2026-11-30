import { prisma } from '@/lib/prisma';

export type DataQualityIssue = {
  severity: 'critical' | 'warning' | 'info';
  code: string;
  title: string;
  count: number;
  description: string;
  examples?: string[];
};

export type DataQualityReport = {
  generatedAt: string;
  totals: {
    levels: number;
    subjects: number;
    sources: number;
    units: number;
    lessons: number;
    activeLessons: number;
    phases: number;
    plans: number;
    revisions: number;
    importBatches: number;
  };
  lessonsByVerification: Array<{ status: string; count: number }>;
  plansByStatus: Array<{ status: string; count: number }>;
  coverageGaps: Array<{ level: string; subject: string }>;
  completeness: {
    withObjective: number;
    withMaterials: number;
    withFivePhases: number;
    withSource: number;
    score: number;
  };
  issues: DataQualityIssue[];
};

export async function buildDataQualityReport(): Promise<DataQualityReport> {
  const [
    levels,
    subjects,
    sources,
    units,
    lessonCount,
    activeLessonCount,
    phaseCount,
    planCount,
    revisionCount,
    importCount,
    lessonsByVerification,
    plansByStatus,
    lessons,
    plans,
    unverifiedSources,
    sourcesWithoutChecksum,
  ] = await Promise.all([
    prisma.level.findMany({ orderBy: { id: 'asc' } }),
    prisma.subject.findMany({ orderBy: { id: 'asc' } }),
    prisma.lessonSource.count(),
    prisma.curriculumUnit.count(),
    prisma.lesson.count(),
    prisma.lesson.count({ where: { isActive: true } }),
    prisma.lessonPhase.count(),
    prisma.dailyPlan.count(),
    prisma.planRevision.count(),
    prisma.importBatch.count(),
    prisma.lesson.groupBy({ by: ['verificationStatus'], _count: { _all: true } }),
    prisma.dailyPlan.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.lesson.findMany({
      select: {
        id: true,
        title: true,
        levelId: true,
        subjectId: true,
        pathway: true,
        lessonNumber: true,
        objective: true,
        competency: true,
        prerequisites: true,
        materials: true,
        pageRef: true,
        sourceId: true,
        verificationStatus: true,
        durationMinutes: true,
        isActive: true,
        phases: { select: { phase: true, teacherActivity: true, learnerActivity: true, durationMinutes: true } },
      },
    }),
    prisma.dailyPlan.findMany({
      select: {
        id: true,
        title: true,
        status: true,
        contentOrigin: true,
        lessonId: true,
        objective: true,
        durationMinutes: true,
        phases: { select: { durationMinutes: true, teacherActivity: true, learnerActivity: true } },
      },
    }),
    prisma.lessonSource.count({ where: { verificationStatus: { not: 'VERIFIED' } } }),
    prisma.lessonSource.count({ where: { checksum: null } }),
  ]);

  const coverageMap = new Map<string, number>();
  for (const lesson of lessons) {
    const key = `${lesson.levelId}:${lesson.subjectId}`;
    coverageMap.set(key, (coverageMap.get(key) || 0) + 1);
  }
  const coverageGaps: Array<{ level: string; subject: string }> = [];
  for (const level of levels) {
    for (const subject of subjects) {
      if (!coverageMap.get(`${level.id}:${subject.id}`)) {
        coverageGaps.push({ level: level.name, subject: subject.name });
      }
    }
  }

  const withObjective = lessons.filter((lesson) => Boolean(lesson.objective?.trim())).length;
  const withMaterials = lessons.filter((lesson) => Boolean(lesson.materials?.trim())).length;
  const withFivePhases = lessons.filter((lesson) => lesson.phases.length >= 5).length;
  const withSource = lessons.filter((lesson) => Boolean(lesson.sourceId)).length;
  const score = activeLessonCount
    ? Math.round(
        (lessons
          .filter((lesson) => lesson.isActive)
          .filter(
            (lesson) =>
              Boolean(lesson.objective?.trim()) &&
              Boolean(lesson.materials?.trim()) &&
              lesson.phases.length >= 5,
          ).length /
          activeLessonCount) *
          100,
      )
    : 0;

  const missingObjective = lessons.filter((lesson) => !lesson.objective?.trim());
  const missingMaterials = lessons.filter((lesson) => !lesson.materials?.trim());
  const missingPageRef = lessons.filter((lesson) => !lesson.pageRef?.trim());
  const missingAny = lessons.filter(
    (lesson) =>
      !lesson.objective?.trim() ||
      !lesson.competency?.trim() ||
      !lesson.prerequisites?.trim() ||
      !lesson.materials?.trim() ||
      !lesson.pageRef?.trim(),
  );
  const noPhases = lessons.filter((lesson) => lesson.phases.length === 0);
  const fewerThanFive = lessons.filter((lesson) => lesson.phases.length > 0 && lesson.phases.length < 5);
  const emptyPhaseActivity = lessons.flatMap((lesson) =>
    lesson.phases
      .filter((phase) => !phase.teacherActivity.trim() || !phase.learnerActivity.trim())
      .map((phase) => `${lesson.title} — ${phase.phase}`),
  );
  const durationMismatch = lessons.filter((lesson) => {
    if (!lesson.phases.length) return false;
    const total = lesson.phases.reduce((sum, phase) => sum + phase.durationMinutes, 0);
    return total !== lesson.durationMinutes;
  });

  const titleGroups = new Map<string, typeof lessons>();
  for (const lesson of lessons) {
    const key = `${lesson.levelId}:${lesson.subjectId}:${lesson.pathway}:${lesson.title.trim()}`;
    const group = titleGroups.get(key) || [];
    group.push(lesson);
    titleGroups.set(key, group);
  }
  const duplicateTitles = [...titleGroups.values()].filter((group) => group.length > 1);

  const plansWithoutPhases = plans.filter((plan) => plan.phases.length === 0);
  const plansWithFewerPhases = plans.filter((plan) => plan.phases.length > 0 && plan.phases.length < 5);
  const plansDurationMismatch = plans.filter((plan) => {
    if (!plan.phases.length) return false;
    return plan.phases.reduce((sum, phase) => sum + phase.durationMinutes, 0) !== plan.durationMinutes;
  });
  const plansMissingObjective = plans.filter((plan) => !plan.objective?.trim());
  const sourcePlansWithoutLesson = plans.filter((plan) => plan.contentOrigin === 'SOURCE' && !plan.lessonId);

  const issues: DataQualityIssue[] = ([
    {
      severity: 'critical',
      code: 'LESSONS_WITHOUT_PHASES',
      title: 'دروس بدون مراحل تعليم صريح',
      count: noPhases.length,
      description: 'لا يمكن توليد مذكرة من درس بلا مراحل. أضف المراحل أو عطّل الدرس.',
      examples: noPhases.slice(0, 5).map((lesson) => lesson.title),
    },
    {
      severity: 'critical',
      code: 'PLANS_WITHOUT_PHASES',
      title: 'مذكرات محفوظة بدون مراحل',
      count: plansWithoutPhases.length,
      description: 'مذكرات ناقصة لا تصلح للطباعة. راجعها من صفحة المذكرات.',
      examples: plansWithoutPhases.slice(0, 5).map((plan) => plan.title),
    },
    {
      severity: 'warning',
      code: 'FEWER_THAN_FIVE_PHASES',
      title: 'دروس بأقل من خمس مراحل',
      count: fewerThanFive.length,
      description: 'المراحل الخمس هي البنية المعتمدة للتعليم الصريح؛ راجع الناقص.',
      examples: fewerThanFive.slice(0, 5).map((lesson) => lesson.title),
    },
    {
      severity: 'warning',
      code: 'PLANS_FEWER_THAN_FIVE_PHASES',
      title: 'مذكرات بأقل من خمس مراحل',
      count: plansWithFewerPhases.length,
      description: 'المذكرة المحفوظة ناقصة البنية؛ أكمل المراحل من محرر المذكرة.',
      examples: plansWithFewerPhases.slice(0, 5).map((plan) => plan.title),
    },
    {
      severity: 'warning',
      code: 'EMPTY_PHASE_ACTIVITY',
      title: 'أنشطة مراحل فارغة',
      count: emptyPhaseActivity.length,
      description: 'حقول نشاط الأستاذ أو المتعلم فارغة. لا تُملأ آلياً ويجب تحريرها.',
      examples: emptyPhaseActivity.slice(0, 5),
    },
    {
      severity: 'warning',
      code: 'MISSING_LESSON_FIELDS',
      title: 'دروس بحقول ناقصة',
      count: missingAny.length,
      description: 'الهدف أو الكفاية أو المكتسبات أو الوسائل أو مرجع الصفحة غير مكتمل.',
      examples: missingAny.slice(0, 5).map((lesson) => lesson.title),
    },
    {
      severity: 'warning',
      code: 'MISSING_OBJECTIVE',
      title: 'دروس بدون هدف تعلمي',
      count: missingObjective.length,
      description: 'الهدف أساسي في المذكرة؛ الحقل الفارغ يظهر صراحة في PDF.',
      examples: missingObjective.slice(0, 5).map((lesson) => lesson.title),
    },
    {
      severity: 'info',
      code: 'MISSING_MATERIALS',
      title: 'دروس بدون وسائل',
      count: missingMaterials.length,
      description: 'يمكن أن يكون المصدر نفسه بلا وسائل؛ تُترك فارغة بدل اختلاقها.',
      examples: missingMaterials.slice(0, 5).map((lesson) => lesson.title),
    },
    {
      severity: 'info',
      code: 'MISSING_PAGE_REF',
      title: 'دروس بدون مرجع صفحة',
      count: missingPageRef.length,
      description: 'مرجع الصفحة يساعد على التحقق من المصدر الورقي.',
      examples: missingPageRef.slice(0, 5).map((lesson) => lesson.title),
    },
    {
      severity: 'warning',
      code: 'DURATION_MISMATCH',
      title: 'اختلاف مجموع مدة المراحل عن مدة الدرس',
      count: durationMismatch.length,
      description: 'مجموع مدد المراحل لا يساوي المدة المعلنة للدرس.',
      examples: durationMismatch.slice(0, 5).map((lesson) => lesson.title),
    },
    {
      severity: 'warning',
      code: 'DUPLICATE_TITLES',
      title: 'عناوين دروس مكررة داخل نفس التركيبة',
      count: duplicateTitles.length,
      description: 'قد تكون دروساً مختلفة بنفس العنوان أو تكراراً فعلياً. راجعها يدوياً.',
      examples: duplicateTitles.slice(0, 5).map((group) => `${group[0].title} (${group.length})`),
    },
    {
      severity: 'warning',
      code: 'UNVERIFIED_SOURCES',
      title: 'مصادر غير متحقق منها',
      count: unverifiedSources,
      description: 'معظم المصادر ملفات أساتذة أو بيانات تراثية، وليست وثائق رسمية.',
    },
    {
      severity: 'info',
      code: 'SOURCES_WITHOUT_CHECKSUM',
      title: 'مصادر بدون بصمة SHA-256',
      count: sourcesWithoutChecksum,
      description: 'غياب البصمة يمنع التحقق من عدم تغيّر الملف.',
    },
    {
      severity: 'info',
      code: 'PLANS_DURATION_MISMATCH',
      title: 'مذكرات بمدة مراحل غير متوازنة',
      count: plansDurationMismatch.length,
      description: 'قد تكون نتيجة تحرير يدوي مقصود. راجعها قبل المصادقة.',
      examples: plansDurationMismatch.slice(0, 5).map((plan) => plan.title),
    },
    {
      severity: 'info',
      code: 'PLANS_MISSING_OBJECTIVE',
      title: 'مذكرات بدون هدف',
      count: plansMissingObjective.length,
      description: 'مذكرات يدوية أو محررة حُذف منها الهدف.',
      examples: plansMissingObjective.slice(0, 5).map((plan) => plan.title),
    },
    {
      severity: 'critical',
      code: 'SOURCE_PLAN_WITHOUT_LESSON',
      title: 'مذكرات مصدرها «المقرر» بلا درس مرتبط',
      count: sourcePlansWithoutLesson.length,
      description: 'عدم اتساق في المحتوى: يجب أن ترتبط مذكرة المصدر بدرس أو تُوسم يدوية.',
      examples: sourcePlansWithoutLesson.slice(0, 5).map((plan) => plan.title),
    },
    {
      severity: 'info',
      code: 'COVERAGE_GAPS',
      title: 'تركيبات مستوى/مادة بلا دروس',
      count: coverageGaps.length,
      description: 'هذه التركيبات ستظهر للأساتذة برسالة صريحة وخيار المذكرة اليدوية.',
      examples: coverageGaps.slice(0, 8).map((gap) => `${gap.level} — ${gap.subject}`),
    },
  ] satisfies DataQualityIssue[]).filter((issue) => issue.count > 0);

  return {
    generatedAt: new Date().toISOString(),
    totals: {
      levels: levels.length,
      subjects: subjects.length,
      sources,
      units,
      lessons: lessonCount,
      activeLessons: activeLessonCount,
      phases: phaseCount,
      plans: planCount,
      revisions: revisionCount,
      importBatches: importCount,
    },
    lessonsByVerification: lessonsByVerification.map((row) => ({
      status: row.verificationStatus,
      count: row._count._all,
    })),
    plansByStatus: plansByStatus.map((row) => ({ status: row.status, count: row._count._all })),
    coverageGaps,
    completeness: {
      withObjective,
      withMaterials,
      withFivePhases,
      withSource,
      score,
    },
    issues,
  };
}
