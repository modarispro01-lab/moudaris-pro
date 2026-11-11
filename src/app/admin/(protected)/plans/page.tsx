import Link from 'next/link';
import { CalendarDays, ClipboardCheck, Filter, Search } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { STATUS_LABELS, formatDate } from '@/components/planner/types';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 20;

export default async function AdminPlansPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  const params = await searchParams;
  const q = (params.q || '').slice(0, 120);
  const status = params.status || '';
  const page = Math.max(1, Number(params.page) || 1);
  const where = {
    ...(status ? { status } : {}),
    ...(q
      ? {
          OR: [
            { title: { contains: q } },
            { teacherName: { contains: q } },
            { schoolName: { contains: q } },
          ],
        }
      : {}),
  };

  const [plans, total] = await Promise.all([
    prisma.dailyPlan.findMany({
      where,
      include: {
        level: true,
        subject: true,
        lesson: true,
        _count: { select: { phases: true, revisions: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.dailyPlan.count({ where }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const query = new URLSearchParams();
  if (q) query.set('q', q);
  if (status) query.set('status', status);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-primary">
          <ClipboardCheck className="h-6 w-6 text-secondary" /> مذكرات الأساتذة
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          مراجعة المذكرات المحفوظة على الأجهزة، مصادقتها أو أرشفتها. المذكرات مجهولة الهوية ولا ترتبط بحساب أستاذ.
        </p>
      </div>

      <form method="get" className="grid gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-[minmax(0,1fr)_180px_auto]">
        <label className="relative block">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input name="q" defaultValue={q} placeholder="عنوان، أستاذ، مؤسسة…" className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 pr-9 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" />
        </label>
        <select name="status" defaultValue={status} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
          <option value="">كل الحالات</option>
          {Object.entries(STATUS_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-extrabold text-white"><Filter className="h-4 w-4" /> تصفية</button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-[12px]">
            <thead className="bg-slate-50 text-[10.5px] font-extrabold text-slate-500">
              <tr>
                <th className="px-3 py-3">المذكرة</th>
                <th className="px-3 py-3">المستوى / المادة</th>
                <th className="px-3 py-3">التاريخ</th>
                <th className="px-3 py-3">المراحل</th>
                <th className="px-3 py-3">النسخة</th>
                <th className="px-3 py-3">الجهاز</th>
                <th className="px-3 py-3">الحالة</th>
                <th className="px-3 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {plans.map((plan) => (
                <tr key={plan.id} className="hover:bg-slate-50/60">
                  <td className="max-w-[260px] px-3 py-3">
                    <p className="font-extrabold text-slate-800">{plan.title}</p>
                    <p className="mt-0.5 text-[10px] font-bold text-slate-400">{plan.teacherName || 'أستاذ غير مسمى'} • {plan.schoolName || 'مؤسسة غير مسماة'}</p>
                  </td>
                  <td className="px-3 py-3 font-bold text-slate-600">{plan.level.name}<br /><span className="text-[10px] text-slate-400">{plan.subject.name}</span></td>
                  <td className="whitespace-nowrap px-3 py-3 text-[10.5px] font-bold text-slate-500"><CalendarDays className="mb-0.5 inline h-3.5 w-3.5" /> {formatDate(plan.planDate)}</td>
                  <td className="px-3 py-3"><span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${plan._count.phases === 5 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{plan._count.phases}/5</span></td>
                  <td className="px-3 py-3 text-[10.5px] font-bold text-slate-500">{plan._count.revisions}</td>
                  <td className="px-3 py-3 font-mono text-[9.5px] text-slate-400">{plan.deviceId.slice(0, 8)}…</td>
                  <td className="px-3 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ${plan.status === 'VALIDATED' ? 'bg-emerald-50 text-emerald-700' : plan.status === 'ARCHIVED' ? 'bg-slate-100 text-slate-500' : 'bg-amber-50 text-amber-700'}`}>{STATUS_LABELS[plan.status] || plan.status}</span>
                  </td>
                  <td className="px-3 py-3"><Link href={`/admin/plans/${plan.id}`} className="rounded-lg bg-primary/5 px-2.5 py-1.5 text-[10.5px] font-extrabold text-primary hover:bg-primary/10">مراجعة</Link></td>
                </tr>
              ))}
              {plans.length === 0 ? <tr><td colSpan={8} className="px-4 py-10 text-center text-sm font-bold text-slate-400">لا توجد مذكرات مطابقة.</td></tr> : null}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-[11px] font-bold text-slate-500">
          <span>{total} مذكرة — الصفحة {page} من {pages}</span>
          <div className="flex gap-2">
            {page > 1 ? <Link href={`/admin/plans?${query.toString()}&page=${page - 1}`} className="rounded-lg border border-slate-200 px-3 py-1.5 hover:bg-slate-50">السابق</Link> : null}
            {page < pages ? <Link href={`/admin/plans?${query.toString()}&page=${page + 1}`} className="rounded-lg border border-slate-200 px-3 py-1.5 hover:bg-slate-50">التالي</Link> : null}
          </div>
        </div>
      </div>
    </div>
  );
}
