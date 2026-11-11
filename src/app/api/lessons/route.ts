import { handleApiError, jsonError, jsonOk, queryObject } from '@/lib/api';
import { listLessons } from '@/lib/plans';
import { lessonQuerySchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const parsed = lessonQuerySchema.safeParse(queryObject(request));
    if (!parsed.success) {
      return jsonError('معايير البحث غير صالحة.', 422, parsed.error.issues);
    }
    const result = await listLessons(parsed.data);
    return jsonOk({ ok: true, ...result });
  } catch (error) {
    return handleApiError(error);
  }
}
