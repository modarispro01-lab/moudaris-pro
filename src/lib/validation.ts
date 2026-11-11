import { z } from 'zod';
import { PHASE_KEYS } from '@/lib/pedagogy/explicitInstruction';

/**
 * Shared validation schemas.
 *
 * Every value that enters the application through an API route, a server
 * action or a form is validated here. The schemas also enforce hard length
 * limits so that a malicious request cannot store megabytes of text in the
 * database or in a generated PDF.
 */

const shortText = (max = 160) => z.string().trim().max(max);
const longText = (max = 4000) => z.string().trim().max(max);

export const PLAN_TEMPLATES = ['formal', 'compact'] as const;
export const PLAN_STATUSES = ['DRAFT', 'VALIDATED', 'ARCHIVED'] as const;
export const VERIFICATION_STATUSES = [
  'VERIFIED',
  'PARTIALLY_VERIFIED',
  'SOURCE_METADATA_ONLY',
  'LEGACY_UNVERIFIED',
  'UNVERIFIED',
] as const;

export const isoDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'التاريخ يجب أن يكون بصيغة YYYY-MM-DD')
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, 'التاريخ غير موجود في التقويم');

export const planContextSchema = z.object({
  academicYear: shortText(20).min(4, 'السنة الدراسية مطلوبة'),
  regionName: shortText(120).optional().default(''),
  directorateName: shortText(120).optional().default(''),
  schoolName: shortText(160).optional().default(''),
  teacherName: shortText(120).optional().default(''),
  levelId: z.coerce.number().int().positive('المستوى مطلوب'),
  subjectId: z.coerce.number().int().positive('المادة مطلوبة'),
  pathway: shortText(120).optional().default(''),
  weekNumber: z.coerce.number().int().min(1).max(40).optional().nullable(),
  sessionNumber: z.coerce.number().int().min(1).max(60).optional().nullable(),
  planDate: isoDateSchema,
  durationMinutes: z.coerce.number().int().min(25).max(240).default(60),
  template: z.enum(PLAN_TEMPLATES).default('formal'),
  notes: longText(4000).optional().default(''),
});

export const planPhaseSchema = z.object({
  phase: z.enum(PHASE_KEYS),
  titleAr: shortText(180).min(1, 'عنوان المرحلة مطلوب'),
  teacherActivity: longText(4000).default(''),
  learnerActivity: longText(4000).default(''),
  durationMinutes: z.coerce.number().int().min(0).max(240),
  order: z.coerce.number().int().min(1).max(20),
  notes: longText(1000).optional().nullable(),
});

export const manualPlanSchema = z.object({
  title: shortText(240).min(3, 'عنوان الدرس مطلوب'),
  objective: longText(2000).optional().default(''),
  competency: longText(2000).optional().default(''),
  prerequisites: longText(2000).optional().default(''),
  materials: longText(2000).optional().default(''),
  assessment: longText(2000).optional().default(''),
  remediation: longText(2000).optional().default(''),
  lessonNumber: z.coerce.number().int().min(1).max(999).optional().nullable(),
});

const phasesSchema = z
  .array(planPhaseSchema)
  .min(1, 'أضف مرحلة واحدة على الأقل')
  .max(10, 'لا يمكن تجاوز 10 مراحل')
  .superRefine((phases, ctx) => {
    const orders = new Set<number>();
    for (const phase of phases) {
      if (orders.has(phase.order)) {
        ctx.addIssue({
          code: 'custom',
          message: 'ترتيب المراحل يجب أن يكون فريداً',
          path: ['order'],
        });
      }
      orders.add(phase.order);
    }
  });

export const createPlanSchema = z
  .object({
    mode: z.enum(['lesson', 'manual']),
    lessonId: z.string().trim().max(64).optional().nullable(),
    manual: manualPlanSchema.optional().nullable(),
    context: planContextSchema,
    phases: phasesSchema.optional(),
    status: z.enum(PLAN_STATUSES).default('DRAFT'),
  })
  .superRefine((value, ctx) => {
    if (value.mode === 'lesson' && !value.lessonId) {
      ctx.addIssue({
        code: 'custom',
        message: 'يجب اختيار درس من المقرر',
        path: ['lessonId'],
      });
    }
    if (value.mode === 'manual' && !value.manual) {
      ctx.addIssue({
        code: 'custom',
        message: 'يجب تعبئة بطاقة الدرس اليدوية',
        path: ['manual'],
      });
    }
  });

export const updatePlanSchema = z.object({
  context: planContextSchema.optional(),
  title: shortText(240).min(3).optional(),
  objective: longText(2000).optional().nullable(),
  competency: longText(2000).optional().nullable(),
  prerequisites: longText(2000).optional().nullable(),
  materials: longText(2000).optional().nullable(),
  assessment: longText(2000).optional().nullable(),
  remediation: longText(2000).optional().nullable(),
  notes: longText(4000).optional().nullable(),
  status: z.enum(PLAN_STATUSES).optional(),
  phases: phasesSchema.optional(),
  changeNote: shortText(300).optional(),
});

export const sequenceSchema = z.object({
  context: planContextSchema,
  lessonIds: z.array(z.string().trim().min(1)).min(1, 'اختر درساً واحداً على الأقل').max(20),
  startDate: isoDateSchema,
  spacingDays: z.coerce.number().int().min(0).max(14).default(1),
  sameDay: z.boolean().default(false),
  sessionStart: z.coerce.number().int().min(1).max(60).default(1),
  weekStart: z.coerce.number().int().min(1).max(40).default(1),
  status: z.enum(PLAN_STATUSES).default('DRAFT'),
});

export const preferencesSchema = z.object({
  fullName: shortText(120).optional().default(''),
  schoolName: shortText(160).optional().default(''),
  regionName: shortText(120).optional().default(''),
  directorateName: shortText(120).optional().default(''),
  academicYear: shortText(20).optional().default('2026/2027'),
  defaultTemplate: z.enum(PLAN_TEMPLATES).default('formal'),
  defaultDuration: z.coerce.number().int().min(25).max(240).default(60),
});

export const planListQuerySchema = z.object({
  q: shortText(120).optional().default(''),
  status: z.enum(PLAN_STATUSES).optional(),
  levelId: z.coerce.number().int().positive().optional(),
  subjectId: z.coerce.number().int().positive().optional(),
  from: isoDateSchema.optional(),
  to: isoDateSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const lessonQuerySchema = z.object({
  levelId: z.coerce.number().int().positive('المستوى مطلوب'),
  subjectId: z.coerce.number().int().positive('المادة مطلوبة'),
  pathway: shortText(120).optional().default(''),
  q: shortText(120).optional().default(''),
  weekNumber: z.coerce.number().int().min(1).max(40).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

export type PlanContextInput = z.infer<typeof planContextSchema>;
export type PlanPhaseInput = z.infer<typeof planPhaseSchema>;
export type CreatePlanInput = z.infer<typeof createPlanSchema>;
export type UpdatePlanInput = z.infer<typeof updatePlanSchema>;
export type SequenceInput = z.infer<typeof sequenceSchema>;
export type PreferencesInput = z.infer<typeof preferencesSchema>;
export type PlanListQuery = z.infer<typeof planListQuerySchema>;
export type LessonQuery = z.infer<typeof lessonQuerySchema>;

/** Converts a YYYY-MM-DD date to a UTC midnight Date. */
export function parsePlanDate(value: string): Date {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) throw new Error('تاريخ غير صالح');
  return date;
}

/** Removes control characters that can corrupt PDF output or logs. */
export function cleanText(value: string | null | undefined): string {
  return (value ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
}

export function formatZodError(error: z.ZodError): string {
  return error.issues
    .slice(0, 4)
    .map((issue) => {
      const path = issue.path.filter((part) => typeof part === 'string').join('.');
      return path ? `${path}: ${issue.message}` : issue.message;
    })
    .join(' — ');
}
