import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Download, Info, ShieldAlert, ShieldCheck } from 'lucide-react';
import { buildDataQualityReport } from '@/lib/dataQuality';
import { VERIFICATION_LABELS } from '@/components/planner/types';

export const dynamic = 'force-dynamic';

function severityStyle(severity: string): string {
  if (severity === 'critical') return 'border-rose-200 bg-rose-50 text-rose-800';
  if (severity === 'warning') return 'border-amber-200 bg-amber-50 text-amber-800';
  return 'border-sky-200 bg-sky-50 text-sky-800';
}

export default async function DataQualityPage() {
  const report = await buildDataQualityReport();
  const score = report.completeness.score;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-primary">
            <ShieldCheck className="h-6 w-6 text-secondary" /> تقرير جودة البيانات
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            فحص آلي لحالة الدروس والمراحل والمصادر والمذكرات. التقرير للقراءة والمراجعة، ولا يعدّل أي بيانات تلقائياً.
          </p>
        </div>
        <a href="/api/admin/data-quality?download=1" className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-[11.5px] font-extrabold text-white hover:bg-primary/90">
          <Download className="h-4 w-4" /> تنزيل التقرير JSON
        </a>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-extrabold text-slate-500">اكتمال المحتوى الأساسي</p>
            <span className={`rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ${score >= 80 ? 'bg-emerald-50 text-emerald-700' : score >= 50 ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700'}`}>{score}%</span>
          </div>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-gradient-to-l from-secondary to-emerald-400" style={{ width: `${score}%` }} />
          </div>
          <p className="mt-2 text-[10px] font-bold leading-4 text-slate-400">هدف + وسائل + 5 مراحل على الأقل للدروس المفعّلة.</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[11px] font-extrabold text-slate-500">الدروس / المراحل</p>
          <p className="mt-1 text-2xl font-extrabold text-primary">{report.totals.lessons}<span className="text-sm text-slate-400"> / {report.totals.phases}</span></p>
          <p className="mt-1 text-[10px] font-bold text-slate-400">{report.totals.activeLessons} مفعّلاً • {report.totals.units} وحدة</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[11px] font-extrabold text-slate-500">المصادر</p>
          <p className="mt-1 text-2xl font-extrabold text-primary">{report.totals.sources}</p>
          <p className="mt-1 text-[10px] font-bold text-slate-400">{report.issues.find((issue) => issue.code === 'UNVERIFIED_SOURCES')?.count || 0} غير متحقق منها</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[11px] font-extrabold text-slate-500">المذكرات</p>
          <p className="mt-1 text-2xl font-extrabold text-primary">{report.totals.plans}</p>
          <p className="mt-1 text-[10px] font-bold text-slate-400">{report.totals.revisions} مراجعة محفوظة</p>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-primary"><AlertTriangle className="h-4 w-4 text-amber-500" /> المشكلات المرصودة ({report.issues.length})</h2>
          <div className="mt-3 space-y-2">
            {report.issues.map((issue) => (
              <details key={issue.code} className={`rounded-xl border px-3.5 py-2.5 ${severityStyle(issue.severity)}`}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-[11.5px] font-extrabold">
                    {issue.severity === 'critical' ? <ShieldAlert className="h-4 w-4" /> : issue.severity === 'warning' ? <AlertTriangle className="h-4 w-4" /> : <Info className="h-4 w-4" />}
                    {issue.title}
                  </span>
                  <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-extrabold">{issue.count}</span>
                </summary>
                <p className="mt-2 text-[10.5px] font-bold leading-5 opacity-80">{issue.description}</p>
                {issue.examples?.length ? (
                  <ul className="mt-2 space-y-1 text-[10px] font-bold opacity-80">
                    {issue.examples.map((example, index) => <li key={`${issue.code}-${index}`}>• {example}</li>)}
                  </ul>
                ) : null}
              </details>
            ))}
            {report.issues.length === 0 ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-6 text-center text-sm font-extrabold text-emerald-700">
                <CheckCircle2 className="mx-auto mb-2 h-6 w-6" /> لا توجد مشكلات مرصودة في هذا الفحص.
              </div>
            ) : null}
          </div>
        </section>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-extrabold text-primary">توزيع حالات التحقق</h2>
            <div className="mt-3 space-y-2">
              {report.lessonsByVerification.map((row) => (
                <div key={row.status}>
                  <div className="flex items-center justify-between text-[10.5px] font-bold">
                    <span className="text-slate-600">{VERIFICATION_LABELS[row.status] || row.status}</span>
                    <span className="text-slate-400">{row.count}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-primary/70" style={{ width: `${Math.round((row.count / Math.max(1, report.totals.lessons)) * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-extrabold text-primary">حالة المذكرات</h2>
            <div className="mt-3 space-y-2">
              {report.plansByStatus.map((row) => (
                <div key={row.status} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-[11px] font-bold">
                  <span className="text-slate-600">{row.status}</span>
                  <span className="font-extrabold text-primary">{row.count}</span>
                </div>
              ))}
              {report.plansByStatus.length === 0 ? <p className="text-[10.5px] font-bold text-slate-400">لا توجد مذكرات محفوظة بعد.</p> : null}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-extrabold text-primary">تركيبات بلا دروس</h2>
            <p className="mt-1 text-[10px] font-bold text-slate-400">ستظهر للأساتذة برسالة صريحة + مذكرة يدوية.</p>
            <div className="mt-2 max-h-52 space-y-1 overflow-y-auto">
              {report.coverageGaps.map((gap) => (
                <p key={`${gap.level}-${gap.subject}`} className="rounded bg-amber-50 px-2 py-1 text-[9.5px] font-bold text-amber-700">{gap.level} — {gap.subject}</p>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 text-[9.5px] font-bold leading-4 text-slate-400 shadow-sm">
            <p>تم التوليد: {new Date(report.generatedAt).toISOString().replace('T', ' ').slice(0, 19)} UTC</p>
            <Link href="/admin/sources" className="mt-2 inline-block font-extrabold text-primary underline">مراجعة المصادر</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
