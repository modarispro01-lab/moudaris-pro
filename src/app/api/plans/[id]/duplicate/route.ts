import { assertSameOrigin, checkWriteLimit, handleApiError, jsonError, jsonOk } from '@/lib/api';
import { getDeviceId } from '@/lib/device';
import { duplicatePlan } from '@/lib/plans';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    const deviceId = await getDeviceId();
    if (!deviceId) return jsonError('لا توجد جلسة جهاز.', 401);
    checkWriteLimit(`duplicate:${deviceId}`);
    const { id } = await context.params;
    const plan = await duplicatePlan(id, deviceId);
    return jsonOk({ ok: true, plan }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
