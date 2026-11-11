import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, BookOpenCheck, Database, ShieldCheck, ToggleLeft, ToggleRight } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { PHASE_LABELS, VERIFICATION_LABELS } from '@/components/planner/types';
import { toggleLessonActiveAction, updateLessonAction, updateLessonPhasesAction } from '../actions';

export const dynamic = 'force-dynamic';

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15';

export default async function AdminLessonEditPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { id } = await params;
  const messages = await searchParams;
  const lesson = await prisma.lesson.findUnique({
    where: { id },
    include: {
      level: true,
      subject: true,
      unit: true,
      source: true,
      phases: { orderBy: { order: 'asc' } },
      _count: { select: { plans: true } },
    },
  });
  if (!lesson) notFound();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/admin/lessons" className="inline-flex items-center gap-1 text-[11px] font-extrabold text-slate-500 hover:text-primary">
            <ArrowRight className="h-3.5 w-3.5" /> العودة إلى الدروس
          </Link>
          <h1 className="mt-2 flex items-center gap-2 text-2xl font-extrabold text-primary">
            <BookOpenCheck className="h-6 w-6 text-secondary" /> {lesson.title}
          </h1>
          <p className="mt-1 text-[12px] font-bold text-slate-500">
            {lesson.level.name} • {lesson.subject.name} • {lesson.pathway} • الدرس {lesson.lessonNumber}
          </p>
        </div>
        <form action={toggleLessonActiveAction}>
          <input type="hidden" name="id" value={lesson.id} />
          <input type="hidden" name="next" value={lesson.isActive ? 'false' : 'true'} />
          <button type="submit" className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-[11px] font-extrabold ${lesson.isActive ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
            {lesson.isActive ? <ToggleRight className="h-4 w-4" /> : <ToggleLeft className="h-4 w-4" />}
            {lesson.isActive ? 'تعطيل الدرس' : 'تفعيل الدرس'}
          </button>
        </form>
      </div>

      {messages.ok ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">{messages.ok}</div> : null}
      {messages.error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-800">{messages.error}</div> : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <form action={updateLessonAction} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <input type="hidden" name="id" value={lesson.id} />
            <h2 className="mb-4 text-sm font-extrabold text-primary">بطاقة الدرس</h2>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="block text-xs font-extrabold text-slate-600 md:col-span-2">
                العنوان
                <input name="title" defaultValue={lesson.title} required className={`${inputClass} mt-1`} />
              </label>
              <label className="block text-xs font-extrabold text-slate-600 md:col-span-2">
                الهدف التعلمي
                <textarea name="objective" defaultValue={lesson.objective || ''} rows={3} className={`${inputClass} mt-1`} />
              </label>
              <label className="block text-xs font-extrabold text-slate-600">
                الكفاية
                <textarea name="competency" defaultValue={lesson.competency || ''} rows={3} className={`${inputClass} mt-1`} />
              </label>
              <label className="block text-xs font-extrabold text-slate-600">
                المكتسبات السابقة
                <textarea name="prerequisites" defaultValue={lesson.prerequisites || ''} rows={3} className={`${inputClass} mt-1`} />
              </label>
              <label className="block text-xs font-extrabold text-slate-600 md:col-span-2">
                الوسائل والمواد
                <textarea name="materials" defaultValue={lesson.materials || ''} rows={2} className={`${inputClass} mt-1`} />
              </label>
              <label className="block text-xs font-extrabold text-slate-600">
                المسار
                <input name="pathway" defaultValue={lesson.pathway} className={`${inputClass} mt-1`} />
              </label>
              <label className="block text-xs font-extrabold text-slate-600">
                مرجع الصفحة
                <input name="pageRef" defaultValue={lesson.pageRef || ''} className={`${inputClass} mt-1`} />
              </label>
              <label className="block text-xs font-extrabold text-slate-600">
                المدة (دقيقة)
                <input name="durationMinutes" type="number" min={5} max={300} defaultValue={lesson.durationMinutes} className={`${inputClass} mt-1`} />
              </label>
              <label className="block text-xs font-extrabold text-slate-600">
                حالة التحقق
                <select name="verificationStatus" defaultValue={lesson.verificationStatus} className={`${inputClass} mt-1`}>
                  {Object.entries(VERIFICATION_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-extrabold text-slate-600">
                <input type="checkbox" name="isActive" defaultChecked={lesson.isActive} className="h-4 w-4 accent-primary" />
                الدرس مفعّل ويظهر للأساتذة
              </label>
            </div>
            <button type="submit" className="mt-4 rounded-xl bg-primary px-5 py-2.5 text-sm font-extrabold text-white hover:bg-primary/90">حفظ بطاقة الدرس</button>
          </form>

          <form action={updateLessonPhasesAction} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <input type="hidden" name="lessonId" value={lesson.id} />
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-primary">مراحل التعليم الصريح</h2>
              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${lesson.phases.length === 5 ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'}`}>
                {lesson.phases.length} / 5
              </span>
            </div>
            <div className="space-y-3">
              {lesson.phases.map((phase, index) => (
                <article key={phase.id} className="rounded-xl border border-slate-200 p-3">
                  <input type="hidden" name="phaseId" value={phase.id} />
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] font-extrabold text-slate-500">
                      المرحلة {index + 1} — {PHASE_LABELS[phase.phase] || phase.phase}
                    </p>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-bold text-slate-500">{phase.origin}</span>
                  </div>
                  <input name="phaseTitle" defaultValue={phase.titleAr} className={`${inputClass} mb-2 font-extrabold`} aria-label="عنوان المرحلة" />
                  <div className="grid gap-2 md:grid-cols-2">
                    <label className="block text-[10px] font-extrabold text-slate-500">
                      نشاط الأستاذ(ة)
                      <textarea name="phaseTeacher" defaultValue={phase.teacherActivity} rows={4} className={`${inputClass} mt-1 text-[12px] leading-6`} />
                    </label>
                    <label className="block text-[10px] font-extrabold text-slate-500">
                      نشاط المتعلم(ة)
                      <textarea name="phaseLearner" defaultValue={phase.learnerActivity} rows={4} className={`${inputClass} mt-1 text-[12px] leading-6`} />
                    </label>
                  </div>
                  <label className="mt-2 block w-28 text-[10px] font-extrabold text-slate-500">
                    المدة (دقيقة)
                    <input name="phaseDuration" type="number" min={0} max={240} defaultValue={phase.durationMinutes} className={`${inputClass} mt-1`} />
                  </label>
                </article>
              ))}
            </div>
            <button type="submit" className="mt-4 rounded-xl bg-secondary px-5 py-2.5 text-sm font-extrabold text-white hover:bg-secondary/90">حفظ المراحل</button>
          </form>
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-primary"><ShieldCheck className="h-4 w-4" /> حالة المحتوى</h3>
            <dl className="mt-3 space-y-2 text-[11px]">
              <div className="flex justify-between gap-2"><dt className="font-bold text-slate-400">التحقق</dt><dd className="font-extrabold text-slate-700">{VERIFICATION_LABELS[lesson.verificationStatus] || lesson.verificationStatus}</dd></div>
              <div className="flex justify-between gap-2"><dt className="font-bold text-slate-400">الأصل</dt><dd className="font-extrabold text-slate-700">{lesson.origin}</dd></div>
              <div className="flex justify-between gap-2"><dt className="font-bold text-slate-400">نسخة المحتوى</dt><dd className="font-extrabold text-slate-700">{lesson.contentVersion}</dd></div>
              <div className="flex justify-between gap-2"><dt className="font-bold text-slate-400">مذكرات مرتبطة</dt><dd className="font-extrabold text-slate-700">{lesson._count.plans}</dd></div>
              <div className="flex justify-between gap-2"><dt className="font-bold text-slate-400">الوحدة</dt><dd className="font-extrabold text-slate-700">{lesson.unit?.title || '—'}</dd></div>
            </dl>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-primary"><Database className="h-4 w-4" /> المصدر</h3>
            {lesson.source ? (
              <div className="mt-3 space-y-2 text-[11px] leading-5">
                <p className="font-extrabold text-slate-700">{lesson.source.title}</p>
                <p className="text-slate-500">{lesson.source.publisher || 'ناشر غير محدد'}</p>
                <p className="font-bold text-slate-400">{lesson.source.provenance}</p>
                {lesson.source.checksum ? <p className="break-all rounded bg-slate-50 p-2 font-mono text-[9px] text-slate-500">{lesson.source.checksum}</p> : null}
                {lesson.source.url ? <a href={lesson.source.url} target="_blank" rel="noreferrer noopener" className="block font-extrabold text-primary underline">فتح رابط المصدر</a> : null}
              </div>
            ) : (
              <p className="mt-2 text-[11px] font-bold text-slate-400">لا يوجد مصدر مرتبط. هذا الدرس أُضيف يدوياً.</p>
            )}
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[10.5px] font-bold leading-5 text-amber-800">
            <p className="font-extrabold">تنبيه تحريري</p>
            <p className="mt-1">تعديل الدروس يؤثر على المذكرات الجديدة فقط. المذكرات المحفوظة تحتفظ بنسخة المصدر وقت الإنشاء.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
