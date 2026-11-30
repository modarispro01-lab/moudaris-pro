import { ensureDeviceId } from '@/lib/device';
import { getCatalog } from '@/lib/plans';
import { handleApiError, jsonOk } from '@/lib/api';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const deviceId = await ensureDeviceId();
    const catalog = await getCatalog(deviceId);
    return jsonOk({ ok: true, ...catalog });
  } catch (error) {
    return handleApiError(error);
  }
}
