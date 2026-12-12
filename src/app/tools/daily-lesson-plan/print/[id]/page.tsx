import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, FileDown, Printer, ShieldAlert } from 'lucide-react';
import { isAdmin } from '@/lib/auth';
import { getDeviceId } from '@/lib/device';
import { getPlanById, getPlanForDevice } from '@/lib/plans';
import { formatDate, STATUS_LABELS, VERIFICATION_LABELS, type Plan } from '@/components/planner/types';
import PrintButton from '@/components/planner/PrintButton';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'طباعة المذكرة اليومية',
  robots: { index: false, follow: false },
};

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ template?: string }>;
};

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
      <p className="text-[8px] font-bold text-slate-400">{label}</p>
      <p className="text-[11px] font-extrabold text-slate-800">{value || '—'}</p>
    </div>
  );
}

function CompactPhaseCard({ phase }: { phase: Plan['phases'][number] }) {
  return (
    <div className="break-inside-avoid rounded-xl border border-slate-200 p-2.5">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1">
        <h3 className="text-[10.5px] font-extrabold text-secondary">{phase.titleAr}</h3>
        <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[8.5px] font-bold text-slate-500">{phase.durationMinutes} د</span>
      </div>
      <p className="mt-1 text-[8.5px] font-bold text-slate-400">الأستاذ(ة)</p>
      <p className="whitespace-pre-line text-[9.5px] leading-4">{phase.teacherActivity || '—'}</p>
      <p className="mt-1 text-[8.5px] font-bold text-slate-400">المتعلم(ة)</p>
      <p className="whitespace-pre-line text-[9.5px] leading-4">{phase.learnerActivity || '—'}</p>
    </div>
  );
}

function Document({ plan, compact }: { plan: Plan; compact: boolean }) {
  const warning =
    plan.contentOrigin === 'MANUAL'
      ? 'مذكرة يدوية من إعداد الأستاذ(ة): الحقول الفارغة لم تُملأ آلياً.'
      : plan.lesson?.verificationStatus !== 'VERIFIED'
        ? `تنبيه: المصدر «${plan.lesson?.source?.title || 'غير محدد'}» حالته ${VERIFICATION_LABELS[plan.lesson?.verificationStatus || 'UNVERIFIED']}. يلزم التحقق قبل الاعتماد الرسمي.`
        : null;

  return (
    <article className="print-sheet mx-auto w-full max-w-[210mm] bg-white text-slate-900 shadow-xl print:max-w-none print:shadow-none">
      <header className="relative overflow-hidden bg-primary px-8 pb-5 pt-6 text-white">
        <div className="absolute bottom-0 right-0 h-1.5 w-full bg-accent" />
        <div className="flex items-start justify-between gap-6">
          <div>
            <p className="text-[10px] font-extrabold tracking-wide text-accent">Moudaris Pro</p>
            <h1 className="mt-1 text-2xl font-extrabold">المذكرة اليومية — التعليم الصريح</h1>
            <p className="mt-1 text-[12px] font-bold text-white/70">
              {plan.level.name} • {plan.subject.name} • {plan.academicYear}
            </p>
          </div>
          <div className="shrink-0 rounded-xl bg-white/10 px-3 py-2 text-left">
            <p className="text-[9px] font-bold text-white/60">الحالة</p>
            <p className="text-sm font-extrabold text-accent">{STATUS_LABELS[plan.status] || plan.status}</p>
          </div>
        </div>
      </header>

      <div className="p-8">
        <div className="grid grid-cols-3 gap-2">
          <Meta label="الجهة / المديرية" value={[plan.regionName, plan.directorateName].filter(Boolean).join(' — ')} />
          <Meta label="المؤسسة" value={plan.schoolName || '—'} />
          <Meta label="الأستاذ(ة)" value={plan.teacherName || '—'} />
          <Meta label="المستوى" value={plan.level.name} />
          <Meta label="المادة" value={plan.subject.name} />
          <Meta label="المسار" value={plan.pathway || '—'} />
          <Meta label="الأسبوع / الحصة" value={`${plan.weekNumber ?? '—'} / ${plan.sessionNumber ?? '—'}`} />
          <Meta label="التاريخ" value={formatDate(plan.planDate)} />
          <Meta label="المدة" value={`${plan.durationMinutes} دقيقة`} />
          <Meta label="رقم الدرس" value={plan.lessonNumber ? String(plan.lessonNumber) : '—'} />
          <Meta label="المصدر" value={plan.lesson?.source?.title || (plan.contentOrigin === 'MANUAL' ? 'مذكرة يدوية' : '—')} />
          <Meta label="حالة المصدر" value={plan.contentOrigin === 'MANUAL' ? 'يدوي' : VERIFICATION_LABELS[plan.lesson?.verificationStatus || 'UNVERIFIED']} />
        </div>

        <section className="mt-4">
          <h2 className="border-r-4 border-accent pr-2 text-lg font-extrabold text-primary">{plan.title}</h2>
          <div className="mt-2 grid gap-2 text-[10.5px] leading-5 sm:grid-cols-2">
            <div><span className="font-extrabold text-slate-400">الهدف التعلمي: </span>{plan.objective || 'غير محدد في المصدر'}</div>
            <div><span className="font-extrabold text-slate-400">الكفاية: </span>{plan.competency || 'غير محددة في المصدر'}</div>
            <div><span className="font-extrabold text-slate-400">المكتسبات السابقة: </span>{plan.prerequisites || 'غير محددة في المصدر'}</div>
            <div><span className="font-extrabold text-slate-400">الوسائل: </span>{plan.materials || 'غير محددة في المصدر'}</div>
          </div>
        </section>

        <section className="mt-5">
          <h2 className="mb-2 border-r-4 border-accent pr-2 text-base font-extrabold text-primary">مراحل التعليم الصريح</h2>
          {compact ? (
            <>
              <div className="grid grid-cols-2 gap-2">
                {plan.phases.slice(0, 4).map((phase) => (
                  <CompactPhaseCard key={phase.id || phase.order} phase={phase} />
                ))}
              </div>
              {plan.phases.length > 4 ? (
                <div className="compact-phases-continued mt-4">
                  <h3 className="mb-2 border-r-2 border-accent pr-2 text-[11px] font-extrabold text-slate-500">تكملة مراحل الدرس</h3>
                  <div className="grid grid-cols-1 gap-2">
                    {plan.phases.slice(4).map((phase) => (
                      <CompactPhaseCard key={phase.id || phase.order} phase={phase} />
                    ))}
                  </div>
                </div>
              ) : null}
            </>
          ) : (
            <table className="w-full table-fixed border-collapse text-[10px] leading-5">
              <thead>
                <tr className="bg-primary text-white">
                  <th className="w-[16%] border border-primary px-2 py-2 text-right font-extrabold">المرحلة</th>
                  <th className="w-[8%] border border-primary px-2 py-2 text-right font-extrabold">المدة</th>
                  <th className="w-[38%] border border-primary px-2 py-2 text-right font-extrabold">نشاط الأستاذ(ة)</th>
                  <th className="w-[38%] border border-primary px-2 py-2 text-right font-extrabold">نشاط المتعلم(ة)</th>
                </tr>
              </thead>
              <tbody>
                {plan.phases.map((phase, index) => (
                  <tr key={phase.id || phase.order} className={index % 2 ? 'bg-slate-50' : 'bg-white'}>
                    <td className="break-inside-avoid border border-slate-200 px-2 py-2 align-top font-extrabold text-slate-700">{phase.titleAr}</td>
                    <td className="border border-slate-200 px-2 py-2 align-top font-bold text-slate-500">{phase.durationMinutes} د</td>
                    <td className="whitespace-pre-line border border-slate-200 px-2 py-2 align-top">{phase.teacherActivity || '—'}</td>
                    <td className="whitespace-pre-line border border-slate-200 px-2 py-2 align-top">{phase.learnerActivity || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className={`mt-5 grid break-inside-avoid gap-2 text-[10.5px] leading-6 sm:grid-cols-2 ${compact ? '' : 'print-break-before'}`}>
          <div className="break-inside-avoid rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="font-extrabold text-slate-400">التقويم</p>
            <p className="whitespace-pre-line">{plan.assessment || 'لم يُحدد بعد — يُستكمل من طرف الأستاذ(ة).'}</p>
          </div>
          <div className="break-inside-avoid rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="font-extrabold text-slate-400">المعالجة والدعم</p>
            <p className="whitespace-pre-line">{plan.remediation || 'لم تُحدد بعد — يُستكمل من طرف الأستاذ(ة).'}</p>
          </div>
          {plan.notes ? (
            <div className="break-inside-avoid rounded-lg border border-slate-200 bg-slate-50 p-3 sm:col-span-2">
              <p className="font-extrabold text-slate-400">ملاحظات</p>
              <p className="whitespace-pre-line">{plan.notes}</p>
            </div>
          ) : null}
        </section>

        {warning ? (
          <div className="mt-4 flex break-inside-avoid items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-[10px] font-bold leading-5 text-amber-800">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            {warning}
          </div>
        ) : null}

        <section className="mt-5 break-inside-avoid">
          <h2 className="mb-2 border-r-4 border-accent pr-2 text-base font-extrabold text-primary">ملاحظات المفتش(ة) وتتبع التنفيذ</h2>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-[9px] font-bold text-slate-400">تُستكمل هذه الخانة يدوياً بعد الحصة أو الزيارة التربوية.</p>
            <div className="mt-3 space-y-4">
              {[0, 1, 2].map((line) => (
                <div key={line} className="h-3 border-b border-dashed border-slate-300" />
              ))}
            </div>
          </div>
        </section>

        <section className="mt-5 break-inside-avoid">
          <h2 className="mb-2 border-r-4 border-accent pr-2 text-base font-extrabold text-primary">التوقيعات والاعتماد</h2>
          <div className="grid gap-2 sm:grid-cols-3">
            {[
              { label: 'الأستاذ(ة)', name: plan.teacherName || '' },
              { label: 'مدير(ة) المؤسسة', name: '' },
              { label: 'المفتش(ة) التربوي', name: '' },
            ].map((signature) => (
              <div key={signature.label} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-[9px] font-extrabold text-slate-400">{signature.label}</p>
                {signature.name ? <p className="mt-1 text-[10px] font-extrabold text-slate-700">{signature.name}</p> : null}
                <div className="mt-6 border-t border-dashed border-slate-300 pt-1 text-[8px] font-bold text-slate-400">التاريخ: ....../....../........</div>
              </div>
            ))}
          </div>
        </section>

        <footer className="print-footer mt-6 flex items-center justify-between border-t border-slate-200 pt-2 text-[8px] font-bold text-slate-400">
          <span>Moudaris Pro — مذكرة مولّدة من قاعدة بيانات الدرس</span>
          <span>النسخة {plan.version}</span>
          <span>{formatDate(plan.planDate)}</span>
        </footer>
      </div>
    </article>
  );
}

export default async function PrintPlanPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { template } = await searchParams;
  const admin = await isAdmin();
  const deviceId = await getDeviceId();
  const plan = admin ? await getPlanById(id) : deviceId ? await getPlanForDevice(id, deviceId) : null;
  if (!plan) notFound();

  const compact = template === 'compact';

  return (
    <div className="planner-print-page min-h-screen bg-slate-200 px-3 py-5 print:bg-white print:p-0">
      <div className="print-hide mx-auto mb-4 flex max-w-[210mm] flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/tools/daily-memo-support" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-[11px] font-extrabold text-slate-600 hover:bg-slate-50">
            <ArrowRight className="h-3.5 w-3.5" /> العودة لمذكرة الدعم المكثف
          </Link>
          <PrintButton />
          <a href={`/api/plans/${plan.id}/pdf?template=formal`} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-[11px] font-extrabold text-slate-600 hover:bg-slate-50">
            <FileDown className="h-3.5 w-3.5" /> PDF رسمي
          </a>
          <a href={`/api/plans/${plan.id}/pdf?template=compact`} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-[11px] font-extrabold text-slate-600 hover:bg-slate-50">
            <FileDown className="h-3.5 w-3.5" /> PDF مكثّف
          </a>
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
          <Link href={`?template=formal`} className={`rounded-md px-3 py-1.5 text-[10.5px] font-extrabold ${!compact ? 'bg-white text-primary shadow-sm' : 'text-slate-500'}`}>
            قالب رسمي
          </Link>
          <Link href={`?template=compact`} className={`rounded-md px-3 py-1.5 text-[10.5px] font-extrabold ${compact ? 'bg-white text-primary shadow-sm' : 'text-slate-500'}`}>
            قالب مكثّف
          </Link>
        </div>
      </div>

      <div className="print-hide mx-auto mb-3 flex max-w-[210mm] items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-[10.5px] font-bold text-sky-800">
        <Printer className="h-4 w-4" />
        للطباعة الدقيقة استخدم زر PDF أو «طباعة» مع تفعيل خلفيات الرسوم. المعاينة أدناه هي نفس مستند الطباعة.
      </div>

      <Document plan={plan} compact={compact} />
    </div>
  );
}
