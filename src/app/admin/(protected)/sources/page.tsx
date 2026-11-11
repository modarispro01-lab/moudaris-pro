import Link from 'next/link';
import { Database, ExternalLink, FileSearch, ShieldCheck } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { VERIFICATION_LABELS } from '@/components/planner/types';
import { updateSourceAction } from './actions';

export const dynamic = 'force-dynamic';

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15';

function badgeClass(status: string): string {
  if (status === 'VERIFIED') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (status === 'PARTIALLY_VERIFIED') return 'bg-amber-50 text-amber-700 border-amber-200';
  if (status === 'SOURCE_METADATA_ONLY') return 'bg-sky-50 text-sky-700 border-sky-200';
  return 'bg-rose-50 text-rose-700 border-rose-200';
}

export default async function AdminSourcesPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const messages = await searchParams;
  const sources = await prisma.lessonSource.findMany({
    orderBy: [{ verificationStatus: 'asc' }, { title: 'asc' }],
    include: { _count: { select: { lessons: true, units: true, importBatches: true } } },
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-primary">
            <Database className="h-6 w-6 text-secondary" /> المصادر والتحقق
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-500">
            سجل المصادر التي بُني عليها المحتوى: ملفات Google Drive التي راجعها الفريق، النسخة الموروثة، والبيانات الوصفية فقط. لا يتم جلب أي رابط خارجي تلقائياً.
          </p>
        </div>
        <Link href="/admin/data-quality" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-extrabold text-slate-600 hover:bg-slate-50">
          <ShieldCheck className="h-4 w-4" /> تقرير جودة البيانات
        </Link>
      </div>

      {messages.ok ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">{messages.ok}</div> : null}
      {messages.error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-800">{messages.error}</div> : null}

      <div className="grid gap-4 xl:grid-cols-2">
        {sources.map((source) => (
          <article key={source.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-[14px] font-extrabold leading-6 text-slate-800">{source.title}</h2>
                <p className="mt-0.5 text-[10.5px] font-bold text-slate-400">{source.publisher || 'ناشر غير محدد'} • {source.provenance}</p>
              </div>
              <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[9.5px] font-extrabold ${badgeClass(source.verificationStatus)}`}>
                {VERIFICATION_LABELS[source.verificationStatus] || source.verificationStatus}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-slate-50 px-2 py-1.5"><p className="text-lg font-extrabold text-primary">{source._count.lessons}</p><p className="text-[9px] font-bold text-slate-400">درساً</p></div>
              <div className="rounded-lg bg-slate-50 px-2 py-1.5"><p className="text-lg font-extrabold text-primary">{source._count.units}</p><p className="text-[9px] font-bold text-slate-400">وحدة</p></div>
              <div className="rounded-lg bg-slate-50 px-2 py-1.5"><p className="text-lg font-extrabold text-primary">{source._count.importBatches}</p><p className="text-[9px] font-bold text-slate-400">دفعة استيراد</p></div>
            </div>

            <div className="mt-3 space-y-1.5 text-[10px] leading-5 text-slate-500">
              {source.url ? (
                <a href={source.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 font-extrabold text-primary underline">
                  <ExternalLink className="h-3 w-3" /> فتح المصدر الأصلي
                </a>
              ) : <p className="font-bold text-slate-400">لا يوجد رابط خارجي مسجّل.</p>}
              {source.checksum ? <p className="break-all font-mono text-[9px] text-slate-400">SHA-256: {source.checksum}</p> : <p className="font-bold text-amber-600">لا يوجد بصمة تحقق (checksum).</p>}
              {source.retrievedAt ? <p>تاريخ الاسترجاع: {source.retrievedAt.toISOString().slice(0, 10)}</p> : null}
            </div>

            <details className="mt-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
              <summary className="flex cursor-pointer list-none items-center gap-1.5 text-[10.5px] font-extrabold text-slate-600">
                <FileSearch className="h-3.5 w-3.5" /> مراجعة وتوثيق حالة المصدر
              </summary>
              <form action={updateSourceAction} className="mt-3 space-y-2">
                <input type="hidden" name="id" value={source.id} />
                <label className="block text-[10px] font-extrabold text-slate-500">
                  حالة التحقق
                  <select name="verificationStatus" defaultValue={source.verificationStatus} className={`${inputClass} mt-1 text-[11px]`}>
                    {Object.entries(VERIFICATION_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                  </select>
                </label>
                <label className="block text-[10px] font-extrabold text-slate-500">
                  ملاحظة الترخيص
                  <input name="licenseNote" defaultValue={source.licenseNote || ''} className={`${inputClass} mt-1 text-[11px]`} placeholder="مثال: استخدام تعليمي مع ذكر المصدر" />
                </label>
                <label className="block text-[10px] font-extrabold text-slate-500">
                  ملاحظات المراجعة
                  <textarea name="notes" defaultValue={source.notes || ''} rows={3} className={`${inputClass} mt-1 text-[11px] leading-5`} />
                </label>
                <button type="submit" className="rounded-lg bg-primary px-3 py-2 text-[10.5px] font-extrabold text-white hover:bg-primary/90">حفظ حالة المصدر</button>
                <p className="text-[9px] font-bold leading-4 text-slate-400">تغيير الحالة إلى «مُتحقَّق منها» يسجّل تاريخ التحقق الحالي. لا يغيّر محتوى الدروس تلقائياً.</p>
              </form>
            </details>
          </article>
        ))}
      </div>
    </div>
  );
}
