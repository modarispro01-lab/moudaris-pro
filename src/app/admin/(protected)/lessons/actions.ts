'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { buildPhasesFromLesson } from '@/lib/pedagogy/explicitInstruction';
import { VERIFICATION_STATUSES } from '@/lib/validation';

const lessonSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(3).max(240),
  objective: z.string().trim().max(2000).optional().default(''),
  competency: z.string().trim().max(2000).optional().default(''),
  prerequisites: z.string().trim().max(2000).optional().default(''),
  materials: z.string().trim().max(2000).optional().default(''),
  pageRef: z.string().trim().max(40).optional().default(''),
  pathway: z.string().trim().max(120).optional().default(''),
  durationMinutes: z.coerce.number().int().min(5).max(300),
  verificationStatus: z.enum(VERIFICATION_STATUSES),
  isActive: z.boolean(),
});

function text(value: FormDataEntryValue | null, max = 4000): string {
  return String(value ?? '').slice(0, max).trim();
}

function back(path: string, key: 'ok' | 'error', message: string): never {
  redirect(`${path}?${key}=${encodeURIComponent(message)}`);
}

export async function updateLessonAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const parsed = lessonSchema.safeParse({
    id: text(formData.get('id'), 64),
    title: text(formData.get('title'), 240),
    objective: text(formData.get('objective'), 2000),
    competency: text(formData.get('competency'), 2000),
    prerequisites: text(formData.get('prerequisites'), 2000),
    materials: text(formData.get('materials'), 2000),
    pageRef: text(formData.get('pageRef'), 40),
    pathway: text(formData.get('pathway'), 120),
    durationMinutes: text(formData.get('durationMinutes'), 10),
    verificationStatus: text(formData.get('verificationStatus'), 40),
    isActive: formData.get('isActive') === 'on',
  });

  if (!parsed.success) {
    back('/admin/lessons', 'error', 'بيانات الدرس غير صالحة. تحقق من العنوان والمدة.');
  }

  try {
    await prisma.lesson.update({
      where: { id: parsed.data.id },
      data: {
        title: parsed.data.title,
        objective: parsed.data.objective || null,
        competency: parsed.data.competency || null,
        prerequisites: parsed.data.prerequisites || null,
        materials: parsed.data.materials || null,
        pageRef: parsed.data.pageRef || null,
        pathway: parsed.data.pathway || 'المسار الواحد',
        durationMinutes: parsed.data.durationMinutes,
        verificationStatus: parsed.data.verificationStatus,
        isActive: parsed.data.isActive,
        contentVersion: { increment: 1 },
      },
    });
    await prisma.auditLog.create({
      data: {
        actor: 'admin',
        action: 'LESSON_UPDATED',
        entity: 'Lesson',
        entityId: parsed.data.id,
        details: JSON.stringify({ verificationStatus: parsed.data.verificationStatus, isActive: parsed.data.isActive }),
      },
    });
  } catch {
    back(`/admin/lessons/${parsed.data.id}`, 'error', 'تعذر تحديث الدرس. قد يكون هناك تعارض في البيانات.');
  }

  revalidatePath('/admin/lessons');
  revalidatePath(`/admin/lessons/${parsed.data.id}`);
  revalidatePath('/admin/data-quality');
  back(`/admin/lessons/${parsed.data.id}`, 'ok', 'تم تحديث بطاقة الدرس.');
}

export async function updateLessonPhasesAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const lessonId = text(formData.get('lessonId'), 64);
  const ids = formData.getAll('phaseId').map((value) => text(value, 64));
  const titles = formData.getAll('phaseTitle').map((value) => text(value, 180));
  const teachers = formData.getAll('phaseTeacher').map((value) => text(value, 4000));
  const learners = formData.getAll('phaseLearner').map((value) => text(value, 4000));
  const durations = formData.getAll('phaseDuration').map((value) => Number(text(value, 10)));

  if (!lessonId || ids.length === 0 || ids.length !== titles.length || ids.length !== teachers.length || ids.length !== learners.length || ids.length !== durations.length) {
    back(`/admin/lessons/${lessonId || ''}`, 'error', 'بيانات المراحل غير مكتملة.');
  }
  if (titles.some((title) => title.length < 1) || durations.some((duration) => !Number.isFinite(duration) || duration < 0 || duration > 240)) {
    back(`/admin/lessons/${lessonId}`, 'error', 'كل مرحلة تحتاج عنواناً ومدة صحيحة.');
  }

  const existing = await prisma.lessonPhase.findMany({
    where: { lessonId },
    select: { id: true },
  });
  const allowed = new Set(existing.map((phase) => phase.id));
  if (ids.some((id) => !allowed.has(id))) {
    back(`/admin/lessons/${lessonId}`, 'error', 'محاولة تعديل مرحلة لا تنتمي إلى هذا الدرس.');
  }

  await prisma.$transaction(
    ids.map((id, index) =>
      prisma.lessonPhase.update({
        where: { id },
        data: {
          titleAr: titles[index],
          teacherActivity: teachers[index],
          learnerActivity: learners[index],
          durationMinutes: durations[index],
          origin: 'MANUAL',
        },
      }),
    ),
  );

  await prisma.auditLog.create({
    data: {
      actor: 'admin',
      action: 'LESSON_PHASES_UPDATED',
      entity: 'Lesson',
      entityId: lessonId,
      details: JSON.stringify({ phases: ids.length }),
    },
  });

  revalidatePath(`/admin/lessons/${lessonId}`);
  revalidatePath('/admin/data-quality');
  back(`/admin/lessons/${lessonId}`, 'ok', 'تم تحديث مراحل الدرس.');
}

export async function createLessonAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const schema = z.object({
    levelId: z.coerce.number().int().positive(),
    subjectId: z.coerce.number().int().positive(),
    pathway: z.string().trim().max(120).optional().default('المسار الواحد'),
    lessonNumber: z.coerce.number().int().min(1).max(999),
    title: z.string().trim().min(3).max(240),
    objective: z.string().trim().max(2000).optional().default(''),
    materials: z.string().trim().max(2000).optional().default(''),
    durationMinutes: z.coerce.number().int().min(5).max(300).default(60),
  });
  const parsed = schema.safeParse({
    levelId: text(formData.get('levelId'), 10),
    subjectId: text(formData.get('subjectId'), 10),
    pathway: text(formData.get('pathway'), 120) || 'المسار الواحد',
    lessonNumber: text(formData.get('lessonNumber'), 10),
    title: text(formData.get('title'), 240),
    objective: text(formData.get('objective'), 2000),
    materials: text(formData.get('materials'), 2000),
    durationMinutes: text(formData.get('durationMinutes'), 10) || '60',
  });
  if (!parsed.success) {
    back('/admin/lessons', 'error', 'بيانات الدرس الجديد غير صالحة.');
  }

  try {
    const [level, subject] = await Promise.all([
      prisma.level.findUnique({ where: { id: parsed.data.levelId } }),
      prisma.subject.findUnique({ where: { id: parsed.data.subjectId } }),
    ]);
    if (!level || !subject) back('/admin/lessons', 'error', 'المستوى أو المادة غير موجودة.');

    const lesson = await prisma.lesson.create({
      data: {
        levelId: level.id,
        subjectId: subject.id,
        pathway: parsed.data.pathway,
        lessonNumber: parsed.data.lessonNumber,
        title: parsed.data.title,
        objective: parsed.data.objective || null,
        materials: parsed.data.materials || null,
        durationMinutes: parsed.data.durationMinutes,
        verificationStatus: 'UNVERIFIED',
        origin: 'MANUAL',
        phases: {
          create: buildPhasesFromLesson(
            {
              title: parsed.data.title,
              objective: parsed.data.objective,
              materials: parsed.data.materials,
              subjectName: subject.name,
              levelName: level.name,
              lessonNumber: parsed.data.lessonNumber,
              durationMinutes: parsed.data.durationMinutes,
            },
            { totalMinutes: parsed.data.durationMinutes },
          ).map((phase) => ({
            phase: phase.phase,
            titleAr: phase.titleAr,
            teacherActivity: phase.teacherActivity,
            learnerActivity: phase.learnerActivity,
            durationMinutes: phase.durationMinutes,
            order: phase.order,
            origin: 'MANUAL',
            notes: 'مرحلة مولّدة من بطاقة أضافها المشرف — راجعها قبل الاعتماد.',
          })),
        },
      },
    });

    await prisma.auditLog.create({
      data: {
        actor: 'admin',
        action: 'LESSON_CREATED',
        entity: 'Lesson',
        entityId: lesson.id,
        details: JSON.stringify({ levelId: level.id, subjectId: subject.id, lessonNumber: lesson.lessonNumber }),
      },
    });

    revalidatePath('/admin/lessons');
    revalidatePath('/admin/data-quality');
    redirect(`/admin/lessons/${lesson.id}?ok=${encodeURIComponent('تم إنشاء الدرس. راجع مراحله قبل الاستخدام.')}`);
  } catch (error) {
    if (error instanceof Error && error.message.includes('NEXT_REDIRECT')) throw error;
    back('/admin/lessons', 'error', 'تعذر إنشاء الدرس. تأكد من عدم تكرار رقم الدرس داخل نفس المسار.');
  }
}

export async function toggleLessonActiveAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = text(formData.get('id'), 64);
  const next = formData.get('next') === 'true';
  if (!id) back('/admin/lessons', 'error', 'معرّف الدرس مفقود.');
  await prisma.lesson.update({ where: { id }, data: { isActive: next } });
  await prisma.auditLog.create({
    data: {
      actor: 'admin',
      action: next ? 'LESSON_ACTIVATED' : 'LESSON_DEACTIVATED',
      entity: 'Lesson',
      entityId: id,
    },
  });
  revalidatePath('/admin/lessons');
  revalidatePath(`/admin/lessons/${id}`);
  revalidatePath('/admin/data-quality');
  back(`/admin/lessons/${id}`, 'ok', next ? 'تم تفعيل الدرس.' : 'تم تعطيل الدرس مع الحفاظ على بياناته.');
}
