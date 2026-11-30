'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { VERIFICATION_STATUSES } from '@/lib/validation';

const schema = z.object({
  id: z.string().min(1).max(64),
  verificationStatus: z.enum(VERIFICATION_STATUSES),
  licenseNote: z.string().trim().max(1000).optional().default(''),
  notes: z.string().trim().max(4000).optional().default(''),
});

function text(value: FormDataEntryValue | null, max = 4000): string {
  return String(value ?? '').slice(0, max).trim();
}

export async function updateSourceAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const parsed = schema.safeParse({
    id: text(formData.get('id'), 64),
    verificationStatus: text(formData.get('verificationStatus'), 40),
    licenseNote: text(formData.get('licenseNote'), 1000),
    notes: text(formData.get('notes'), 4000),
  });
  if (!parsed.success) {
    redirect(`/admin/sources?error=${encodeURIComponent('بيانات المصدر غير صالحة.')}`);
  }

  await prisma.lessonSource.update({
    where: { id: parsed.data.id },
    data: {
      verificationStatus: parsed.data.verificationStatus,
      licenseNote: parsed.data.licenseNote || null,
      notes: parsed.data.notes || null,
      verifiedAt:
        parsed.data.verificationStatus === 'VERIFIED' || parsed.data.verificationStatus === 'PARTIALLY_VERIFIED'
          ? new Date()
          : null,
    },
  });

  await prisma.auditLog.create({
    data: {
      actor: 'admin',
      action: 'SOURCE_VERIFICATION_UPDATED',
      entity: 'LessonSource',
      entityId: parsed.data.id,
      details: JSON.stringify({ verificationStatus: parsed.data.verificationStatus }),
    },
  });

  revalidatePath('/admin/sources');
  revalidatePath('/admin/data-quality');
  revalidatePath('/tools/daily-lesson-plan');
  redirect(`/admin/sources?ok=${encodeURIComponent('تم تحديث حالة المصدر.')}`);
}
