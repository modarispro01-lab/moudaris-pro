import { assertSameOrigin, checkWriteLimit, handleApiError, jsonError, jsonOk, readJson } from '@/lib/api';
import { getDeviceId } from '@/lib/device';
import { deletePlan, getPlanForDevice, updatePlan } from '@/lib/plans';
import { updatePlanSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  try {
    const deviceId = await getDeviceId();
    if (!deviceId) return jsonError('لا توجد جلسة جهاز.', 401);
    const { id } = await context.params;
    const plan = await getPlanForDevice(id, deviceId);
    if (!plan) return jsonError('المذكرة غير موجودة.', 404);
    return jsonOk({ ok: true, plan });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    const deviceId = await getDeviceId();
    if (!deviceId) return jsonError('لا توجد جلسة جهاز.', 401);
    checkWriteLimit(`update:${deviceId}`);
    const { id } = await context.params;
    const parsed = updatePlanSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      return jsonError('بيانات التحديث غير صالحة.', 422, parsed.error.issues);
    }
    const plan = await updatePlan(id, deviceId, parsed.data);
    return jsonOk({ ok: true, plan });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    const deviceId = await getDeviceId();
    if (!deviceId) return jsonError('لا توجد جلسة جهاز.', 401);
    checkWriteLimit(`delete:${deviceId}`);
    const { id } = await context.params;
    await deletePlan(id, deviceId);
    return jsonOk({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
