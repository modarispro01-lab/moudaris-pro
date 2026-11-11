'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { put } from '@vercel/blob';
import { requireAdmin } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  UploadValidationError,
  validateResourceFile,
} from '@/lib/uploads';

const resourceSchema = z.object({
  title: z.string().trim().min(3, 'عنوان المورد قصير جداً.').max(200),
  slug: z
    .string()
    .trim()
    .min(3, 'الرابط قصير جداً.')
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'الرابط يجب أن يكون بأحرف لاتينية صغيرة وأرقام وشرطات فقط.'),
  description: z.string().trim().max(1000).optional().default(''),
  fileType: z.enum(['PDF', 'Word', 'Excel', 'PowerPoint']),
  levelId: z.coerce.number().int().positive('المستوى مطلوب.'),
  subjectId: z.coerce.number().int().positive('المادة مطلوبة.'),
});

function text(value: FormDataEntryValue | null, max = 1000): string {
  return String(value ?? '').slice(0, max).trim();
}

function back(key: 'ok' | 'error', message: string): never {
  redirect(`/admin/resources?${key}=${encodeURIComponent(message)}`);
}

export async function createResource(formData: FormData): Promise<void> {
  await requireAdmin();

  const parsed = resourceSchema.safeParse({
    title: text(formData.get('title'), 200),
    slug: text(formData.get('slug'), 100).toLowerCase(),
    description: text(formData.get('description'), 1000),
    fileType: text(formData.get('fileType'), 20) || 'PDF',
    levelId: text(formData.get('levelId'), 10),
    subjectId: text(formData.get('subjectId'), 10),
  });

  if (!parsed.success) {
    back('error', parsed.error.issues[0]?.message || 'بيانات المورد غير صالحة.');
  }

  const [level, subject] = await Promise.all([
    prisma.level.findUnique({ where: { id: parsed.data.levelId } }),
    prisma.subject.findUnique({ where: { id: parsed.data.subjectId } }),
  ]);
  if (!level || !subject) back('error', 'المستوى أو المادة غير موجودة.');

  const file = formData.get('file');
  let fileUrl: string | null = null;

  if (file instanceof File && file.size > 0) {
    try {
      const upload = await validateResourceFile(file);
      const blob = await put(upload.fileName, file, {
        access: 'public',
        contentType: upload.contentType,
        addRandomSuffix: false,
      });
      fileUrl = blob.url;
    } catch (error) {
      if (error instanceof UploadValidationError) back('error', error.message);
      console.error('Resource upload failed:', error);
      back('error', 'تعذر رفع الملف. تحقق من الاتصال وإعدادات التخزين ثم أعد المحاولة.');
    }
  }

  let resourceId: string;
  try {
    const resource = await prisma.resource.create({
      data: {
        title: parsed.data.title,
        slug: parsed.data.slug,
        description: parsed.data.description,
        fileType: parsed.data.fileType,
        fileUrl,
        levelId: level.id,
        subjectId: subject.id,
      },
    });
    resourceId = resource.id;
  } catch {
    back('error', 'تعذر إنشاء المورد. قد يكون الرابط (slug) مستعملاً.');
  }

  await prisma.auditLog.create({
    data: {
      actor: 'admin',
      action: 'RESOURCE_CREATED',
      entity: 'Resource',
      entityId: resourceId,
      details: JSON.stringify({ levelId: level.id, subjectId: subject.id, hasFile: Boolean(fileUrl) }),
    },
  });

  revalidatePath('/admin/resources');
  revalidatePath('/resources');
  back('ok', 'تمت إضافة المورد.');
}

export async function deleteResource(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = text(formData.get('id'), 64);
  if (!id) back('error', 'معرّف المورد مفقود.');

  try {
    await prisma.resource.delete({ where: { id } });
  } catch {
    back('error', 'المورد غير موجود أو تعذر حذفه.');
  }

  await prisma.auditLog.create({
    data: {
      actor: 'admin',
      action: 'RESOURCE_DELETED',
      entity: 'Resource',
      entityId: id,
    },
  });

  revalidatePath('/admin/resources');
  revalidatePath('/resources');
  back('ok', 'تم حذف المورد.');
}
