/**
 * Explicit Instruction pedagogical engine.
 *
 * The engine is deterministic and database-driven. It never calls an AI
 * service. Every generated activity is derived from fields that already exist
 * in the lesson record. When a source field is missing, the engine says so
 * explicitly instead of inventing content.
 */

export const PHASE_KEYS = [
  'PREPARATION',
  'MODELING',
  'GUIDED_PRACTICE',
  'INDEPENDENT_PRACTICE',
  'ASSESSMENT_REMEDIATION',
] as const;

export type PhaseKey = (typeof PHASE_KEYS)[number];

export const PHASE_LABELS: Record<PhaseKey, { ar: string; short: string; hint: string }> = {
  PREPARATION: {
    ar: 'التهيئة واستحضار المكتسبات',
    short: 'التهيئة',
    hint: 'مراجعة التعلمات السابقة، تقديم الهدف، وربط التعلم الجديد بالمكتسبات.',
  },
  MODELING: {
    ar: 'النمذجة — أنا أفعل',
    short: 'النمذجة',
    hint: 'تقديم النموذج، شرح الخطوات، التفكير بصوت مرتفع، وتوضيح الاستراتيجية.',
  },
  GUIDED_PRACTICE: {
    ar: 'الممارسة الموجهة — نحن نفعل',
    short: 'الممارسة الموجهة',
    hint: 'أنشطة موجهة وأسئلة متدرجة وتغذية راجعة فورية وتصحيح الأخطاء.',
  },
  INDEPENDENT_PRACTICE: {
    ar: 'الممارسة المستقلة — أنتم تفعلون',
    short: 'الممارسة المستقلة',
    hint: 'تطبيق فردي مستقل والتحقق من الاستيعاب وتحديد التعثرات.',
  },
  ASSESSMENT_REMEDIATION: {
    ar: 'التقويم والدعم والمعالجة',
    short: 'التقويم والمعالجة',
    hint: 'تقويم تحقق الأهداف، رصد التعثرات، وأنشطة المعالجة والتتبع.',
  },
};

export type GeneratedPhase = {
  phase: PhaseKey;
  titleAr: string;
  teacherActivity: string;
  learnerActivity: string;
  durationMinutes: number;
  order: number;
  origin: 'DERIVED' | 'MANUAL' | 'SOURCE' | 'SUGGESTED';
  notes?: string | null;
};

export type LessonSourceFields = {
  title: string;
  objective?: string | null;
  competency?: string | null;
  prerequisites?: string | null;
  materials?: string | null;
  routine?: string | null;
  numbers?: string | null;
  ops?: string | null;
  game?: string | null;
  independent?: string | null;
  subjectName?: string | null;
  levelName?: string | null;
  lessonNumber?: number | null;
  durationMinutes?: number | null;
};

const EMPTY_SOURCE = 'لم ترد تفاصيل في المصدر — يُستكمل من طرف الأستاذ(ة).';

function clean(value: string | null | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

function present(value: string | null | undefined, fallback = EMPTY_SOURCE): string {
  const text = clean(value);
  return text || fallback;
}

function isReviewLesson(lessonNumber: number | null | undefined): boolean {
  return [6, 12, 18, 24].includes(Number(lessonNumber));
}

function isFrenchSubject(subjectName: string | null | undefined): boolean {
  return /فرنسية/i.test(clean(subjectName));
}

function isMathSubject(subjectName: string | null | undefined): boolean {
  return /رياضيات/.test(clean(subjectName));
}

/**
 * Splits a session into five durations that always add up to the requested
 * total. Every phase receives at least five minutes, so the smallest valid
 * session is 25 minutes. Leftover minutes are assigned by the largest
 * fractional remainder, which keeps the distribution stable and testable.
 */
export function allocatePhaseDurations(totalMinutes: number): number[] {
  const total = Math.max(25, Math.round(Number(totalMinutes) || 0));
  const weights = [0.14, 0.24, 0.28, 0.18, 0.16];
  const remaining = total - 25;
  const extras = weights.map((weight) => Math.floor(remaining * weight));
  let leftover = remaining - extras.reduce((sum, value) => sum + value, 0);
  const byFraction = weights
    .map((weight, index) => ({ index, fraction: remaining * weight - extras[index] }))
    .sort((a, b) => b.fraction - a.fraction);
  for (let index = 0; leftover > 0; index += 1, leftover -= 1) {
    extras[byFraction[index % byFraction.length].index] += 1;
  }
  return extras.map((extra) => 5 + extra);
}

/**
 * Builds a five-phase Explicit Instruction sequence from a lesson record.
 * The function is intentionally conservative: it only rephrases/structures
 * the teacher and learner activities that are already present in the source.
 */
export function buildPhasesFromLesson(
  lesson: LessonSourceFields,
  options?: { totalMinutes?: number },
): GeneratedPhase[] {
  const total = Math.max(25, Number(options?.totalMinutes || lesson.durationMinutes || 60));
  const review = isReviewLesson(lesson.lessonNumber);
  const french = isFrenchSubject(lesson.subjectName);
  const math = isMathSubject(lesson.subjectName);

  const routine = present(lesson.routine);
  const numbers = present(lesson.numbers);
  const ops = present(lesson.ops);
  const game = present(lesson.game);
  const independent = present(lesson.independent);
  const objective = present(lesson.objective, 'الهدف التعلمي غير محدد في المصدر.');
  const materials = present(lesson.materials, 'لم تُحدد الوسائل في المصدر.');

  const preparationTeacher = review
    ? `مراجعة وتوليف التعلمات السابقة. ${routine}`
    : `استحضار المكتسبات السابقة وربطها بالدرس الجديد. ${routine}`;

  const modelingTeacher = review
    ? `استحضار ما تم تعلّمه في البنية السابقة وتوضيح معايير الإنجاز. ${numbers}`
    : math
      ? `تقديم النموذج خطوة بخطوة مع التفكير بصوت مرتفع: ${numbers}`
      : `تقديم النموذج وشرح خطوات الإنجاز مع التفكير بصوت مرتفع: ${numbers}`;

  const guidedTeacher = review
    ? `إنجاز أنشطة المراجعة والتوليف وتصحيح الأخطاء فورياً: ${ops}`
    : `إنجاز أنشطة موجهة وأسئلة متدرجة مع تغذية راجعة فورية: ${ops}`;

  const independentTeacher = `توجيه المتعلمين إلى التطبيق الفردي وملاحظة التعثرات.`;
  const independentLearner = present(
    independent,
    french
      ? "L'élève réalise l'activité individuellement."
      : 'ينجز المتعلم(ة) النشاط الفردي بشكل مستقل.',
  );

  const assessmentTeacher = review
    ? `تمرير رائز التحقق من أهداف البنية ورصد التعثرات. ${game}`
    : `تقويم تحقق الهدف التعلمي ورصد التعثرات وتحديد أنشطة المعالجة. ${game}`;

  const learnerAssessment = review
    ? 'يشارك المتعلم(ة) في أنشطة التقويم ويستثمر نتائج التصحيح.'
    : 'ينجز المتعلم(ة) أنشطة التقويم ويعبّر عن تعثراته ليستفيد من المعالجة.';

  const base: Array<Omit<GeneratedPhase, 'durationMinutes'>> = [
    {
      phase: 'PREPARATION',
      titleAr: PHASE_LABELS.PREPARATION.ar,
      teacherActivity: `${preparationTeacher}\nالهدف التعلمي المعلن: ${objective}`,
      learnerActivity:
        'يستحضر المتعلم(ة) مكتسباته السابقة ويشارك في الإجابة عن أسئلة المراجعة، ثم يستمع إلى الهدف التعلمي.',
      order: 1,
      origin: 'DERIVED',
      notes: 'مشتقة من حقل الافتتاح والهدف في بطاقة الدرس.',
    },
    {
      phase: 'MODELING',
      titleAr: PHASE_LABELS.MODELING.ar,
      teacherActivity: `${modelingTeacher}\nالوسائل: ${materials}`,
      learnerActivity:
        french
          ? "L'élève observe le modèle, écoute la démarche et pose des questions."
          : 'يلاحظ المتعلم(ة) النموذج ويستمع إلى خطوات الإنجاز والتفكير بصوت مرتفع ويطرح أسئلته.',
      order: 2,
      origin: 'DERIVED',
      notes: 'مشتقة من النشاط الرئيسي والوسائل في بطاقة الدرس.',
    },
    {
      phase: 'GUIDED_PRACTICE',
      titleAr: PHASE_LABELS.GUIDED_PRACTICE.ar,
      teacherActivity: guidedTeacher,
      learnerActivity:
        french
          ? "L'élève participe aux activités guidées, répond aux questions et corrige ses erreurs."
          : 'يشارك المتعلم(ة) في الأنشطة الموجهة ويجيب عن الأسئلة المتدرجة ويصحح أخطاءه بتوجيه من الأستاذ(ة).',
      order: 3,
      origin: 'DERIVED',
      notes: 'مشتقة من حقل الأنشطة/العمليات واللعبة التربوية.',
    },
    {
      phase: 'INDEPENDENT_PRACTICE',
      titleAr: PHASE_LABELS.INDEPENDENT_PRACTICE.ar,
      teacherActivity: independentTeacher,
      learnerActivity: independentLearner,
      order: 4,
      origin: 'DERIVED',
      notes: 'مشتقة من حقل الممارسة المستقلة.',
    },
    {
      phase: 'ASSESSMENT_REMEDIATION',
      titleAr: PHASE_LABELS.ASSESSMENT_REMEDIATION.ar,
      teacherActivity: assessmentTeacher,
      learnerActivity: learnerAssessment,
      order: 5,
      origin: 'DERIVED',
      notes: 'مشتقة من حقل اللعبة/التقويم في بطاقة الدرس.',
    },
  ];

  // Distribute the requested duration proportionally across the five phases.
  const durations = allocatePhaseDurations(total);
  return base.map((phase, index) => ({ ...phase, durationMinutes: durations[index] }));
}

/** Empty, clearly labelled phases for a manually created plan. */
export function buildManualPhases(totalMinutes = 60): GeneratedPhase[] {
  const durations = allocatePhaseDurations(totalMinutes);
  return PHASE_KEYS.map((phase, index) => ({
    phase,
    titleAr: PHASE_LABELS[phase].ar,
    teacherActivity: '',
    learnerActivity: '',
    durationMinutes: durations[index],
    order: index + 1,
    origin: 'MANUAL' as const,
    notes: 'حقل فارغ في خطة يدوية — يُحرَّر من طرف الأستاذ(ة).',
  }));
}

export function phaseLabel(key: string): string {
  return PHASE_LABELS[key as PhaseKey]?.ar || key;
}

export function isPhaseKey(value: string): value is PhaseKey {
  return (PHASE_KEYS as readonly string[]).includes(value);
}
