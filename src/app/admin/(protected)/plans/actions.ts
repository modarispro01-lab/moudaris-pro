'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PLAN_STATUSES } from '@/lib/validation';

const schema = z.object({
  id: z.string().min(1).max(64),
  status: z.enum(PLAN_STATUSES),
});

export async function setPlanStatusAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const parsed = schema.safeParse({
    id: String(formData.get('id') || '').slice(0, 64),
    status: String(formData.get('status') || ''),
  });
  if (!parsed.success) {
    redirect(`/admin/plans?error=${encodeURIComponent('بيانات المذكرة غير صالحة.')}`);
  }

  await prisma.dailyPlan.update({
    where: { id: parsed.data.id },
    data: { status: parsed.data.status },
  });

  await prisma.auditLog.create({
    data: {
      actor: 'admin',
      action: 'PLAN_STATUS_UPDATED',
      entity: 'DailyPlan',
      entityId: parsed.data.id,
      details: JSON.stringify({ status: parsed.data.status }),
    },
  });

  revalidatePath('/admin/plans');
  revalidatePath(`/admin/plans/${parsed.data.id}`);
  redirect(`/admin/plans/${parsed.data.id}?ok=${encodeURIComponent('تم تحديث حالة المذكرة.')}`);
}
