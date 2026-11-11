import { assertSameOrigin, checkWriteLimit, handleApiError, jsonError, jsonOk, queryObject, readJson } from '@/lib/api';
import { ensureDeviceId } from '@/lib/device';
import { createPlan, listPlans } from '@/lib/plans';
import { createPlanSchema, planListQuerySchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const deviceId = await ensureDeviceId();
    const parsed = planListQuerySchema.safeParse(queryObject(request));
    if (!parsed.success) {
      return jsonError('معايير التصفية غير صالحة.', 422, parsed.error.issues);
    }
    const result = await listPlans(deviceId, parsed.data);
    return jsonOk({ ok: true, ...result });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const deviceId = await ensureDeviceId();
    checkWriteLimit(`create:${deviceId}`);
    const parsed = createPlanSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      return jsonError('بيانات المذكرة غير صالحة.', 422, parsed.error.issues);
    }
    const plan = await createPlan(deviceId, parsed.data);
    return jsonOk({ ok: true, plan }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
