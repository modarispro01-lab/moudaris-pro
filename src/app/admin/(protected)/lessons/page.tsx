import Link from 'next/link';
import { BookOpenCheck, Filter, Plus, Search, ShieldAlert } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { VERIFICATION_LABELS } from '@/components/planner/types';
import { createLessonAction } from './actions';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 20;

function badgeClass(status: string): string {
  if (status === 'VERIFIED') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (status === 'PARTIALLY_VERIFIED') return 'bg-amber-50 text-amber-700 border-amber-200';
  if (status === 'SOURCE_METADATA_ONLY') return 'bg-sky-50 text-sky-700 border-sky-200';
  return 'bg-rose-50 text-rose-700 border-rose-200';
}

export default async function AdminLessonsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; levelId?: string; subjectId?: string; status?: string; page?: string; ok?: string; error?: string }>;
}) {
  const params = await searchParams;
  const q = (params.q || '').slice(0, 120);
  const levelId = Number(params.levelId) || undefined;
  const subjectId = Number(params.subjectId) || undefined;
  const status = params.status || '';
  const page = Math.max(1, Number(params.page) || 1);

  const where = {
    ...(q
      ? {
          OR: [
            { title: { contains: q } },
            { objective: { contains: q } },
            { materials: { contains: q } },
          ],
        }
      : {}),
    ...(levelId ? { levelId } : {}),
    ...(subjectId ? { subjectId } : {}),
    ...(status ? { verificationStatus: status } : {}),
  };

  const [lessons, total, levels, subjects, byStatus] = await Promise.all([
    prisma.lesson.findMany({
      where,
      include: {
        level: true,
        subject: true,
        unit: true,
        source: true,
        _count: { select: { phases: true, plans: true } },
      },
      orderBy: [{ levelId: 'asc' }, { subjectId: 'asc' }, { pathway: 'asc' }, { lessonNumber: 'asc' }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.lesson.count({ where }),
    prisma.level.findMany({ orderBy: { id: 'asc' } }),
    prisma.subject.findMany({ orderBy: { id: 'asc' } }),
    prisma.lesson.groupBy({ by: ['verificationStatus'], _count: { _all: true } }),
  ]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const query = new URLSearchParams();
  if (q) query.set('q', q);
  if (levelId) query.set('levelId', String(levelId));
  if (subjectId) query.set('subjectId', String(subjectId));
  if (status) query.set('status', status);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-primary">
            <BookOpenCheck className="h-6 w-6 text-secondary" /> الدروس والمراحل
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            راجع المحتوى، صحّح الحقول الناقصة، وثّق حالة التحقق، وعدّل مراحل التعليم الصريح. لا يُنشر أي تعديل على الموقع قبل موافقة صريحة.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {byStatus.map((row) => (
            <span key={row.verificationStatus} className={`rounded-full border px-2.5 py-1 text-[10.5px] font-extrabold ${badgeClass(row.verificationStatus)}`}>
              {VERIFICATION_LABELS[row.verificationStatus] || row.verificationStatus}: {row._count._all}
            </span>
          ))}
        </div>
      </div>

      {params.ok ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">{params.ok}</div> : null}
      {params.error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-800">{params.error}</div> : null}

      <form className="grid gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-[minmax(0,1fr)_160px_160px_180px_auto]" method="get">
        <label className="relative block">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input name="q" defaultValue={q} placeholder="بحث في العنوان أو الهدف أو الوسائل…" className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 pr-9 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" />
        </label>
        <select name="levelId" defaultValue={levelId || ''} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm">
          <option value="">كل المستويات</option>
          {levels.map((level) => <option key={level.id} value={level.id}>{level.name}</option>)}
        </select>
        <select name="subjectId" defaultValue={subjectId || ''} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm">
          <option value="">كل المواد</option>
          {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
        </select>
        <select name="status" defaultValue={status} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm">
          <option value="">كل حالات التحقق</option>
          {Object.entries(VERIFICATION_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-extrabold text-white hover:bg-primary/90">
          <Filter className="h-4 w-4" /> تصفية
        </button>
      </form>

      <details className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-extrabold text-primary">
          <Plus className="h-4 w-4" /> إضافة درس جديد (محتوى يدوي موسوم)
        </summary>
        <form action={createLessonAction} className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          <label className="block text-xs font-extrabold text-slate-600">
            المستوى
            <select name="levelId" required className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
              {levels.map((level) => <option key={level.id} value={level.id}>{level.name}</option>)}
            </select>
          </label>
          <label className="block text-xs font-extrabold text-slate-600">
            المادة
            <select name="subjectId" required className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
              {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
            </select>
          </label>
          <label className="block text-xs font-extrabold text-slate-600">
            المسار
            <input name="pathway" defaultValue="المسار الواحد" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
          </label>
          <label className="block text-xs font-extrabold text-slate-600">
            رقم الدرس
            <input name="lessonNumber" type="number" min={1} max={999} required className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
          </label>
          <label className="block text-xs font-extrabold text-slate-600">
            المدة (دقيقة)
            <input name="durationMinutes" type="number" min={5} max={300} defaultValue={60} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
          </label>
          <label className="block text-xs font-extrabold text-slate-600">
            العنوان
            <input name="title" required className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
          </label>
          <label className="block text-xs font-extrabold text-slate-600 md:col-span-2">
            الهدف
            <textarea name="objective" rows={2} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
          </label>
          <label className="block text-xs font-extrabold text-slate-600">
            الوسائل
            <textarea name="materials" rows={2} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
          </label>
          <div className="md:col-span-2 lg:col-span-3">
            <button type="submit" className="rounded-xl bg-secondary px-4 py-2.5 text-sm font-extrabold text-white hover:bg-secondary/90">إنشاء الدرس</button>
            <span className="mr-2 text-[10.5px] font-bold text-slate-400">يُنشأ بحالة «غير مُتحقَّق منها» ومراحل موسومة كتحرير يدوي.</span>
          </div>
        </form>
      </details>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-[12px]">
            <thead className="bg-slate-50 text-[10.5px] font-extrabold text-slate-500">
              <tr>
                <th className="px-3 py-3">#</th>
                <th className="px-3 py-3">الدرس</th>
                <th className="px-3 py-3">المستوى / المادة</th>
                <th className="px-3 py-3">المسار</th>
                <th className="px-3 py-3">المراحل</th>
                <th className="px-3 py-3">المصدر</th>
                <th className="px-3 py-3">التحقق</th>
                <th className="px-3 py-3">الحالة</th>
                <th className="px-3 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lessons.map((lesson) => (
                <tr key={lesson.id} className="hover:bg-slate-50/60">
                  <td className="px-3 py-3 font-bold text-slate-400">{lesson.lessonNumber}</td>
                  <td className="max-w-[280px] px-3 py-3">
                    <p className="font-extrabold text-slate-800">{lesson.title}</p>
                    <p className="mt-0.5 truncate text-[10px] text-slate-400">{lesson.objective || 'هدف غير محدد'}</p>
                  </td>
                  <td className="px-3 py-3 font-bold text-slate-600">{lesson.level.name}<br /><span className="text-[10px] text-slate-400">{lesson.subject.name}</span></td>
                  <td className="px-3 py-3 text-[10.5px] font-bold text-slate-500">{lesson.pathway}</td>
                  <td className="px-3 py-3">
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${lesson._count.phases === 5 ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'}`}>
                      {lesson._count.phases} / 5
                    </span>
                    {lesson._count.plans > 0 ? <p className="mt-1 text-[9.5px] text-slate-400">{lesson._count.plans} مذكرة</p> : null}
                  </td>
                  <td className="max-w-[150px] px-3 py-3 text-[10px] font-bold text-slate-500">{lesson.source?.title || '—'}</td>
                  <td className="px-3 py-3">
                    <span className={`inline-flex rounded-full border px-2 py-0.5 text-[9.5px] font-extrabold ${badgeClass(lesson.verificationStatus)}`}>
                      {VERIFICATION_LABELS[lesson.verificationStatus] || lesson.verificationStatus}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    {lesson.isActive ? <span className="text-[10px] font-extrabold text-emerald-600">مفعّل</span> : <span className="text-[10px] font-extrabold text-rose-600">معطّل</span>}
                  </td>
                  <td className="px-3 py-3">
                    <Link href={`/admin/lessons/${lesson.id}`} className="rounded-lg bg-primary/5 px-2.5 py-1.5 text-[10.5px] font-extrabold text-primary hover:bg-primary/10">تحرير</Link>
                  </td>
                </tr>
              ))}
              {lessons.length === 0 ? (
                <tr><td colSpan={9} className="px-4 py-10 text-center text-sm font-bold text-slate-400"><ShieldAlert className="mx-auto mb-2 h-6 w-6" />لا توجد دروس مطابقة.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-3 text-[11px] font-bold text-slate-500">
          <span>{total} درساً — الصفحة {page} من {pages}</span>
          <div className="flex gap-2">
            {page > 1 ? <Link href={`/admin/lessons?${query.toString()}&page=${page - 1}`} className="rounded-lg border border-slate-200 px-3 py-1.5 hover:bg-slate-50">السابق</Link> : null}
            {page < pages ? <Link href={`/admin/lessons?${query.toString()}&page=${page + 1}`} className="rounded-lg border border-slate-200 px-3 py-1.5 hover:bg-slate-50">التالي</Link> : null}
          </div>
        </div>
      </div>
    </div>
  );
}
