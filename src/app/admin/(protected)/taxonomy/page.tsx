import Link from 'next/link';
import { BookOpenCheck, GraduationCap, Layers3, Plus, Save, Trash2 } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import {
  createLevelAction,
  createSubjectAction,
  deleteLevelAction,
  deleteSubjectAction,
  renameLevelAction,
  renameSubjectAction,
} from './actions';

export const dynamic = 'force-dynamic';

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15';

export default async function AdminTaxonomyPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const messages = await searchParams;
  const [levels, subjects, years, phaseCount] = await Promise.all([
    prisma.level.findMany({
      orderBy: { id: 'asc' },
      include: { _count: { select: { lessons: true, units: true, plans: true, resources: true } } },
    }),
    prisma.subject.findMany({
      orderBy: { id: 'asc' },
      include: { _count: { select: { lessons: true, units: true, plans: true, resources: true } } },
    }),
    prisma.academicYear.findMany({ orderBy: { label: 'desc' } }),
    prisma.lessonPhase.count(),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-primary">
          <Layers3 className="h-6 w-6 text-secondary" /> المستويات والمواد والسنوات
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          إدارة التصنيفات التي تُبنى عليها المذكرات. حذف تصنيف مرتبط بدروس أو مذكرات ممنوع لحماية البيانات.
        </p>
      </div>

      {messages.ok ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">{messages.ok}</div> : null}
      {messages.error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-800">{messages.error}</div> : null}

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-primary"><GraduationCap className="h-4 w-4" /> المستويات</h2>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-extrabold text-slate-500">{levels.length}</span>
          </div>
          <form action={createLevelAction} className="mt-3 flex gap-2">
            <input name="name" required placeholder="اسم مستوى جديد" className={inputClass} />
            <button type="submit" className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-primary px-3 py-2 text-[11px] font-extrabold text-white"><Plus className="h-3.5 w-3.5" /> إضافة</button>
          </form>
          <div className="mt-3 space-y-2">
            {levels.map((level) => (
              <div key={level.id} className="rounded-xl border border-slate-200 p-2.5">
                <form action={renameLevelAction} className="flex gap-2">
                  <input type="hidden" name="id" value={level.id} />
                  <input name="name" defaultValue={level.name} className={`${inputClass} text-[12px] font-extrabold`} />
                  <button type="submit" className="rounded-lg border border-slate-200 px-2 text-slate-500 hover:bg-slate-50" title="حفظ الاسم"><Save className="h-3.5 w-3.5" /></button>
                </form>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[9.5px] font-bold text-slate-400">
                  <span>{level._count.lessons} درساً</span>
                  <span>{level._count.units} وحدة</span>
                  <span>{level._count.plans} مذكرة</span>
                  <form action={deleteLevelAction} className="mr-auto">
                    <input type="hidden" name="id" value={level.id} />
                    <button type="submit" disabled={Boolean(level._count.lessons || level._count.units || level._count.plans || level._count.resources)} className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-rose-500 hover:bg-rose-50 disabled:opacity-30" title="حذف المستوى إن كان فارغاً">
                      <Trash2 className="h-3 w-3" /> حذف
                    </button>
                  </form>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-primary"><BookOpenCheck className="h-4 w-4" /> المواد</h2>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-extrabold text-slate-500">{subjects.length}</span>
          </div>
          <form action={createSubjectAction} className="mt-3 flex gap-2">
            <input name="name" required placeholder="اسم مادة جديدة" className={inputClass} />
            <button type="submit" className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-primary px-3 py-2 text-[11px] font-extrabold text-white"><Plus className="h-3.5 w-3.5" /> إضافة</button>
          </form>
          <div className="mt-3 space-y-2">
            {subjects.map((subject) => (
              <div key={subject.id} className="rounded-xl border border-slate-200 p-2.5">
                <form action={renameSubjectAction} className="flex gap-2">
                  <input type="hidden" name="id" value={subject.id} />
                  <input name="name" defaultValue={subject.name} className={`${inputClass} text-[12px] font-extrabold`} />
                  <button type="submit" className="rounded-lg border border-slate-200 px-2 text-slate-500 hover:bg-slate-50" title="حفظ الاسم"><Save className="h-3.5 w-3.5" /></button>
                </form>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[9.5px] font-bold text-slate-400">
                  <span>{subject._count.lessons} درساً</span>
                  <span>{subject._count.units} وحدة</span>
                  <span>{subject._count.plans} مذكرة</span>
                  <form action={deleteSubjectAction} className="mr-auto">
                    <input type="hidden" name="id" value={subject.id} />
                    <button type="submit" disabled={Boolean(subject._count.lessons || subject._count.units || subject._count.plans || subject._count.resources)} className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-rose-500 hover:bg-rose-50 disabled:opacity-30" title="حذف المادة إن كانت فارغة">
                      <Trash2 className="h-3 w-3" /> حذف
                    </button>
                  </form>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-extrabold text-primary">السنوات الدراسية</h2>
          <div className="mt-3 space-y-2">
            {years.map((year) => (
              <div key={year.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 text-[12px]">
                <span className="font-extrabold text-slate-700">{year.label}</span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${year.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                  {year.isActive ? 'نشطة' : 'غير نشطة'}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-extrabold text-primary">الحصص والمراحل</h2>
          <p className="mt-2 text-[11.5px] leading-6 text-slate-500">
            تُدار الحصص داخل كل درس عبر خمس مراحل تعليم صريح. مجموع المراحل المخزّنة حالياً: <strong>{phaseCount}</strong>.
            يمكن تعديل مراحل أي درس من صفحة تحرير الدرس.
          </p>
          <Link href="/admin/lessons" className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-primary/5 px-3 py-2 text-[11px] font-extrabold text-primary hover:bg-primary/10">
            <BookOpenCheck className="h-4 w-4" /> الانتقال إلى الدروس
          </Link>
        </section>
      </div>
    </div>
  );
}
