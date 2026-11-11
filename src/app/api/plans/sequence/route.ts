import { assertSameOrigin, checkWriteLimit, handleApiError, jsonError, jsonOk, readJson } from '@/lib/api';
import { ensureDeviceId } from '@/lib/device';
import { createSequence } from '@/lib/plans';
import { sequenceSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const deviceId = await ensureDeviceId();
    checkWriteLimit(`sequence:${deviceId}`);
    const parsed = sequenceSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      return jsonError('بيانات السلسلة غير صالحة.', 422, parsed.error.issues);
    }
    const plans = await createSequence(deviceId, parsed.data);
    return jsonOk({ ok: true, plans, count: plans.length }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
