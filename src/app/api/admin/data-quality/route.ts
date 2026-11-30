import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { buildDataQualityReport } from '@/lib/dataQuality';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  await requireAdmin();
  const report = await buildDataQualityReport();
  const download = new URL(request.url).searchParams.get('download') === '1';
  return new NextResponse(JSON.stringify(report, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...(download
        ? { 'Content-Disposition': `attachment; filename="moudaris-data-quality-${report.generatedAt.slice(0, 10)}.json"` }
        : {}),
    },
  });
}
