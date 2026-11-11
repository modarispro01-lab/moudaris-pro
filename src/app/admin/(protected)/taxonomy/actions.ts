'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const nameSchema = z.string().trim().min(2).max(120);

function back(key: 'ok' | 'error', message: string): never {
  redirect(`/admin/taxonomy?${key}=${encodeURIComponent(message)}`);
}

function text(value: FormDataEntryValue | null, max = 120): string {
  return String(value ?? '').slice(0, max).trim();
}

async function audit(action: string, entity: string, entityId: string, details?: unknown) {
  await prisma.auditLog.create({
    data: {
      actor: 'admin',
      action,
      entity,
      entityId,
      details: details ? JSON.stringify(details) : null,
    },
  });
}

export async function createLevelAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const parsed = nameSchema.safeParse(text(formData.get('name')));
  if (!parsed.success) back('error', 'اسم المستوى غير صالح.');
  try {
    const level = await prisma.level.create({ data: { name: parsed.data } });
    await audit('LEVEL_CREATED', 'Level', String(level.id), { name: level.name });
    revalidatePath('/admin/taxonomy');
    back('ok', 'تمت إضافة المستوى.');
  } catch {
    back('error', 'تعذر إضافة المستوى. قد يكون الاسم مستعملاً.');
  }
}

export async function renameLevelAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(text(formData.get('id'), 10));
  const parsed = nameSchema.safeParse(text(formData.get('name')));
  if (!Number.isInteger(id) || id <= 0 || !parsed.success) back('error', 'بيانات المستوى غير صالحة.');
  try {
    await prisma.level.update({ where: { id }, data: { name: parsed.data } });
    await audit('LEVEL_RENAMED', 'Level', String(id), { name: parsed.data });
    revalidatePath('/admin/taxonomy');
    back('ok', 'تم تحديث اسم المستوى.');
  } catch {
    back('error', 'تعذر تحديث المستوى. قد يكون الاسم مستعملاً.');
  }
}

export async function createSubjectAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const parsed = nameSchema.safeParse(text(formData.get('name')));
  if (!parsed.success) back('error', 'اسم المادة غير صالح.');
  try {
    const subject = await prisma.subject.create({ data: { name: parsed.data } });
    await audit('SUBJECT_CREATED', 'Subject', String(subject.id), { name: subject.name });
    revalidatePath('/admin/taxonomy');
    back('ok', 'تمت إضافة المادة.');
  } catch {
    back('error', 'تعذر إضافة المادة. قد يكون الاسم مستعملاً.');
  }
}

export async function renameSubjectAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(text(formData.get('id'), 10));
  const parsed = nameSchema.safeParse(text(formData.get('name')));
  if (!Number.isInteger(id) || id <= 0 || !parsed.success) back('error', 'بيانات المادة غير صالحة.');
  try {
    await prisma.subject.update({ where: { id }, data: { name: parsed.data } });
    await audit('SUBJECT_RENAMED', 'Subject', String(id), { name: parsed.data });
    revalidatePath('/admin/taxonomy');
    back('ok', 'تم تحديث اسم المادة.');
  } catch {
    back('error', 'تعذر تحديث المادة. قد يكون الاسم مستعملاً.');
  }
}

export async function deleteLevelAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(text(formData.get('id'), 10));
  if (!Number.isInteger(id) || id <= 0) back('error', 'معرّف المستوى غير صالح.');
  const counts = await prisma.level.findUnique({
    where: { id },
    include: { _count: { select: { lessons: true, units: true, plans: true, resources: true } } },
  });
  if (!counts) back('error', 'المستوى غير موجود.');
  if (counts._count.lessons || counts._count.units || counts._count.plans || counts._count.resources) {
    back('error', 'لا يمكن حذف مستوى مرتبط بدروس أو مذكرات أو موارد. عطّل الدروس أولاً.');
  }
  await prisma.level.delete({ where: { id } });
  await audit('LEVEL_DELETED', 'Level', String(id));
  revalidatePath('/admin/taxonomy');
  back('ok', 'تم حذف المستوى الفارغ.');
}

export async function deleteSubjectAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(text(formData.get('id'), 10));
  if (!Number.isInteger(id) || id <= 0) back('error', 'معرّف المادة غير صالح.');
  const counts = await prisma.subject.findUnique({
    where: { id },
    include: { _count: { select: { lessons: true, units: true, plans: true, resources: true } } },
  });
  if (!counts) back('error', 'المادة غير موجودة.');
  if (counts._count.lessons || counts._count.units || counts._count.plans || counts._count.resources) {
    back('error', 'لا يمكن حذف مادة مرتبطة بدروس أو مذكرات أو موارد.');
  }
  await prisma.subject.delete({ where: { id } });
  await audit('SUBJECT_DELETED', 'Subject', String(id));
  revalidatePath('/admin/taxonomy');
  back('ok', 'تم حذف المادة الفارغة.');
}
