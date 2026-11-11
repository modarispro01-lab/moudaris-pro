import { assertSameOrigin, handleApiError, jsonError, jsonOk, readJson } from '@/lib/api';
import { ensureDeviceId } from '@/lib/device';
import { savePreferences } from '@/lib/plans';
import { preferencesSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function PUT(request: Request) {
  try {
    assertSameOrigin(request);
    const deviceId = await ensureDeviceId();
    const parsed = preferencesSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      return jsonError('بيانات التفضيلات غير صالحة.', 422, parsed.error.issues);
    }
    const preferences = await savePreferences(deviceId, parsed.data);
    return jsonOk({ ok: true, preferences });
  } catch (error) {
    return handleApiError(error);
  }
}
