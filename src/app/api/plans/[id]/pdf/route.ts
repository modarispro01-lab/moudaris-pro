import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { getDeviceId } from '@/lib/device';
import { getPlanById, getPlanForDevice } from '@/lib/plans';
import { ensureFontFiles, pdfFileName, renderPlanPdf, type PdfTemplate } from '@/lib/pdf/planPdf';
import { handleApiError, jsonError } from '@/lib/api';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { id } = await context.params;
    const url = new URL(request.url);
    const requested = url.searchParams.get('template');
    const template: PdfTemplate = requested === 'compact' ? 'compact' : 'formal';

    const admin = await isAdmin();
    const deviceId = await getDeviceId();
    const plan = admin ? await getPlanById(id) : deviceId ? await getPlanForDevice(id, deviceId) : null;

    if (!plan) return jsonError('المذكرة غير موجودة أو لا تملك صلاحية الوصول إليها.', 404);

    ensureFontFiles();
    const buffer = await renderPlanPdf(plan, template);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${pdfFileName(plan, template)}"`,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
