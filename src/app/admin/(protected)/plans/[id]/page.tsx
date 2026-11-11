import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, CalendarDays, FileDown, Printer, ShieldCheck } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { STATUS_LABELS, VERIFICATION_LABELS, formatDate } from '@/components/planner/types';
import { setPlanStatusAction } from '../actions';

export const dynamic = 'force-dynamic';

export default async function AdminPlanDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { id } = await params;
  const messages = await searchParams;
  const plan = await prisma.dailyPlan.findUnique({
    where: { id },
    include: {
      level: true,
      subject: true,
      lesson: { include: { source: true, unit: true } },
      phases: { orderBy: { order: 'asc' } },
      revisions: { orderBy: { version: 'desc' }, take: 10 },
      teacherProfile: true,
    },
  });
  if (!plan) notFound();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/admin/plans" className="inline-flex items-center gap-1 text-[11px] font-extrabold text-slate-500 hover:text-primary">
            <ArrowRight className="h-3.5 w-3.5" /> العودة إلى المذكرات
          </Link>
          <h1 className="mt-2 text-2xl font-extrabold text-primary">{plan.title}</h1>
          <p className="mt-1 text-[12px] font-bold text-slate-500">
            {plan.level.name} • {plan.subject.name} • {formatDate(plan.planDate)} • النسخة {plan.revisions[0]?.version || 1}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/api/plans/${plan.id}/pdf?template=formal`} className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-[11px] font-extrabold text-white"><FileDown className="h-4 w-4" /> PDF رسمي</a>
          <a href={`/api/plans/${plan.id}/pdf?template=compact`} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-extrabold text-slate-600"><FileDown className="h-4 w-4" /> PDF مكثّف</a>
          <a href={`/tools/daily-lesson-plan/print/${plan.id}?template=formal`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-extrabold text-slate-600"><Printer className="h-4 w-4" /> طباعة</a>
        </div>
      </div>

      {messages.ok ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">{messages.ok}</div> : null}
      {messages.error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-800">{messages.error}</div> : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-extrabold text-primary">بطاقة المذكرة</h2>
            <dl className="mt-3 grid gap-2 text-[11px] sm:grid-cols-2">
              <div className="rounded-lg bg-slate-50 p-2.5"><dt className="font-bold text-slate-400">الأستاذ(ة)</dt><dd className="font-extrabold text-slate-700">{plan.teacherName || '—'}</dd></div>
              <div className="rounded-lg bg-slate-50 p-2.5"><dt className="font-bold text-slate-400">المؤسسة</dt><dd className="font-extrabold text-slate-700">{plan.schoolName || '—'}</dd></div>
              <div className="rounded-lg bg-slate-50 p-2.5"><dt className="font-bold text-slate-400">الجهة / المديرية</dt><dd className="font-extrabold text-slate-700">{[plan.regionName, plan.directorateName].filter(Boolean).join(' — ') || '—'}</dd></div>
              <div className="rounded-lg bg-slate-50 p-2.5"><dt className="font-bold text-slate-400">المسار / الأسبوع / الحصة</dt><dd className="font-extrabold text-slate-700">{plan.pathway || '—'} • {plan.weekNumber ?? '—'} • {plan.sessionNumber ?? '—'}</dd></div>
              <div className="rounded-lg bg-slate-50 p-2.5"><dt className="font-bold text-slate-400">الهدف</dt><dd className="font-extrabold text-slate-700">{plan.objective || 'غير محدد'}</dd></div>
              <div className="rounded-lg bg-slate-50 p-2.5"><dt className="font-bold text-slate-400">الوسائل</dt><dd className="font-extrabold text-slate-700">{plan.materials || 'غير محددة'}</dd></div>
              <div className="rounded-lg bg-slate-50 p-2.5"><dt className="font-bold text-slate-400">التقويم</dt><dd className="font-extrabold text-slate-700">{plan.assessment || '—'}</dd></div>
              <div className="rounded-lg bg-slate-50 p-2.5"><dt className="font-bold text-slate-400">المعالجة</dt><dd className="font-extrabold text-slate-700">{plan.remediation || '—'}</dd></div>
            </dl>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-primary">المراحل ({plan.phases.length})</h2>
              <span className="text-[10px] font-bold text-slate-400">{plan.durationMinutes} دقيقة معلنة</span>
            </div>
            <div className="mt-3 space-y-2">
              {plan.phases.map((phase) => (
                <article key={phase.id} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-[12px] font-extrabold text-secondary">{phase.titleAr}</h3>
                    <div className="flex gap-1.5">
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9.5px] font-bold text-slate-500">{phase.durationMinutes} د</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9.5px] font-bold text-slate-500">{phase.source}{phase.isModified ? ' • محرّرة' : ''}</span>
                    </div>
                  </div>
                  <div className="mt-2 grid gap-2 text-[10.5px] leading-5 sm:grid-cols-2">
                    <div><p className="font-extrabold text-slate-400">الأستاذ(ة)</p><p className="whitespace-pre-line text-slate-600">{phase.teacherActivity || '—'}</p></div>
                    <div><p className="font-extrabold text-slate-400">المتعلم(ة)</p><p className="whitespace-pre-line text-slate-600">{phase.learnerActivity || '—'}</p></div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>

        <aside className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-primary"><ShieldCheck className="h-4 w-4" /> مراجعة إدارية</h2>
            <form action={setPlanStatusAction} className="mt-3 space-y-2">
              <input type="hidden" name="id" value={plan.id} />
              <label className="block text-[10px] font-extrabold text-slate-500">
                الحالة
                <select name="status" defaultValue={plan.status} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
                  {Object.entries(STATUS_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
              </label>
              <button type="submit" className="w-full rounded-xl bg-secondary px-3 py-2.5 text-[11px] font-extrabold text-white hover:bg-secondary/90">تحديث الحالة</button>
            </form>
            <div className="mt-3 rounded-lg bg-slate-50 p-2.5 text-[10px] font-bold leading-5 text-slate-500">
              <p>الجهاز: <span className="font-mono">{plan.deviceId.slice(0, 8)}…</span></p>
              <p>المحتوى: {plan.contentOrigin === 'MANUAL' ? 'يدوي' : 'من المقرر'}</p>
              <p>التحقق: {plan.lesson ? VERIFICATION_LABELS[plan.lesson.verificationStatus] : 'مذكرة يدوية'}</p>
              <p>آخر تحديث: {plan.updatedAt.toISOString().slice(0, 16).replace('T', ' ')}</p>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-extrabold text-primary">المصدر المرتبط</h2>
            {plan.lesson?.source ? (
              <div className="mt-2 space-y-1 text-[10.5px] leading-5 text-slate-600">
                <p className="font-extrabold">{plan.lesson.source.title}</p>
                <p>{plan.lesson.source.publisher || '—'}</p>
                <p className="font-bold text-amber-700">{VERIFICATION_LABELS[plan.lesson.source.verificationStatus] || plan.lesson.source.verificationStatus}</p>
                {plan.lesson.source.url ? <a href={plan.lesson.source.url} target="_blank" rel="noreferrer noopener" className="font-extrabold text-primary underline">فتح المصدر</a> : null}
              </div>
            ) : <p className="mt-2 text-[10.5px] font-bold text-slate-400">لا يوجد مصدر (مذكرة يدوية).</p>}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-extrabold text-primary">سجل المراجعات</h2>
            <div className="mt-2 space-y-1.5">
              {plan.revisions.map((revision) => (
                <div key={revision.id} className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[10px] font-bold text-slate-500">
                  <span className="font-extrabold text-slate-700">v{revision.version}</span> — {revision.changeNote || 'تحديث'} • {revision.createdAt.toISOString().slice(0, 10)}
                </div>
              ))}
            </div>
          </section>

          <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 text-[10px] font-bold leading-5 text-sky-800">
            <CalendarDays className="mb-1 h-4 w-4" />
            المصادقة الإدارية تغيّر حالة المذكرة فقط. لا تعدّل محتواها ولا تنشره على الموقع العام.
          </div>
        </aside>
      </div>
    </div>
  );
}
