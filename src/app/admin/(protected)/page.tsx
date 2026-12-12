import Link from 'next/link';
import {
  BookOpenCheck,
  ClipboardCheck,
  Database,
  FileWarning,
  Layers3,
  Library,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export default async function AdminDashboard() {
  const [
    lessons,
    activeLessons,
    sources,
    plans,
    drafts,
    missingObjective,
    missingPhases,
    unverifiedSources,
    levels,
    subjects,
    auditLogs,
  ] = await Promise.all([
    prisma.lesson.count(),
    prisma.lesson.count({ where: { isActive: true } }),
    prisma.lessonSource.count(),
    prisma.dailyPlan.count(),
    prisma.dailyPlan.count({ where: { status: 'DRAFT' } }),
    prisma.lesson.count({ where: { OR: [{ objective: null }, { objective: '' }] } }),
    prisma.lesson.count({ where: { phases: { none: {} } } }),
    prisma.lessonSource.count({ where: { verificationStatus: { not: 'VERIFIED' } } }),
    prisma.level.count(),
    prisma.subject.count(),
    prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 8 }),
  ]);

  const stats = [
    { title: 'الدروس', value: lessons, sub: `${activeLessons} مفعّلاً`, icon: BookOpenCheck, href: '/admin/lessons', color: 'bg-primary' },
    { title: 'المذكرات', value: plans, sub: `${drafts} مسودة`, icon: ClipboardCheck, href: '/admin/plans', color: 'bg-secondary' },
    { title: 'المصادر', value: sources, sub: `${unverifiedSources} تحتاج تحققاً`, icon: Library, href: '/admin/sources', color: 'bg-amber-500' },
    { title: 'المستويات والمواد', value: `${levels} / ${subjects}`, sub: 'تصنيفات نشطة', icon: Layers3, href: '/admin/taxonomy', color: 'bg-sky-600' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 rounded-full bg-primary/5 px-2.5 py-1 text-[10px] font-extrabold text-primary">
            <ShieldCheck className="h-3.5 w-3.5" /> مساحة محلية محمية
          </p>
          <h1 className="mt-2 text-2xl font-extrabold text-primary">نظرة عامة على المنصة</h1>
          <p className="mt-1 text-sm text-slate-500">مراجعة المحتوى التربوي وجودة البيانات قبل أي نشر رسمي.</p>
        </div>
        <Link href="/tools/daily-memo-support" className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-[11.5px] font-extrabold text-white hover:bg-primary/90">
          <Sparkles className="h-4 w-4" /> فتح مذكرة الدعم المكثف
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Link key={stat.title} href={stat.href} className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="flex items-center justify-between">
              <span className={`flex h-10 w-10 items-center justify-center rounded-xl text-white ${stat.color}`}><stat.icon className="h-5 w-5" /></span>
              <span className="text-[10px] font-bold text-slate-400 group-hover:text-primary">فتح ←</span>
            </div>
            <p className="mt-3 text-2xl font-extrabold text-primary">{stat.value}</p>
            <p className="text-[11px] font-extrabold text-slate-600">{stat.title}</p>
            <p className="mt-0.5 text-[9.5px] font-bold text-slate-400">{stat.sub}</p>
          </Link>
        ))}
      </div>

      {(missingObjective > 0 || missingPhases > 0) ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-start gap-2.5">
            <FileWarning className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="text-sm font-extrabold text-amber-900">بيانات تحتاج مراجعة قبل النشر</p>
              <p className="mt-1 text-[11px] font-bold leading-5 text-amber-800">
                {missingObjective} درساً بلا هدف تعلمي، و{missingPhases} درساً بلا مراحل. هذه الحقول لا تُملأ آلياً.
              </p>
              <Link href="/admin/data-quality" className="mt-2 inline-flex items-center gap-1 text-[10.5px] font-extrabold text-amber-900 underline">
                <ShieldAlert className="h-3.5 w-3.5" /> فتح تقرير جودة البيانات
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-extrabold text-emerald-800">
          <ShieldCheck className="mb-0.5 mr-1 inline h-4 w-4" /> لا توجد دروس بلا هدف أو بلا مراحل في الفحص السريع.
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-extrabold text-primary">إجراءات سريعة</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Link href="/admin/lessons" className="rounded-xl border border-slate-200 p-3 hover:bg-slate-50">
              <p className="flex items-center gap-2 text-[12px] font-extrabold text-slate-700"><BookOpenCheck className="h-4 w-4 text-primary" /> مراجعة الدروس</p>
              <p className="mt-1 text-[10px] font-bold text-slate-400">تحرير البطاقات والمراحل وحالة التحقق.</p>
            </Link>
            <Link href="/admin/data-quality" className="rounded-xl border border-slate-200 p-3 hover:bg-slate-50">
              <p className="flex items-center gap-2 text-[12px] font-extrabold text-slate-700"><ShieldCheck className="h-4 w-4 text-secondary" /> جودة البيانات</p>
              <p className="mt-1 text-[10px] font-bold text-slate-400">كشف النواقص والتكرار واختلال المدد.</p>
            </Link>
            <Link href="/admin/sources" className="rounded-xl border border-slate-200 p-3 hover:bg-slate-50">
              <p className="flex items-center gap-2 text-[12px] font-extrabold text-slate-700"><Database className="h-4 w-4 text-amber-500" /> المصادر والتحقق</p>
              <p className="mt-1 text-[10px] font-bold text-slate-400">توثيق البصمات وحالة كل مصدر.</p>
            </Link>
            <Link href="/admin/plans" className="rounded-xl border border-slate-200 p-3 hover:bg-slate-50">
              <p className="flex items-center gap-2 text-[12px] font-extrabold text-slate-700"><ClipboardCheck className="h-4 w-4 text-secondary" /> مذكرات الأساتذة</p>
              <p className="mt-1 text-[10px] font-bold text-slate-400">مراجعة ومصادقة أو أرشفة المذكرات.</p>
            </Link>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-extrabold text-primary">آخر العمليات الإدارية</h2>
          <div className="mt-3 space-y-1.5">
            {auditLogs.map((log) => (
              <div key={log.id} className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[10px] font-bold text-slate-500">
                <span className="font-extrabold text-slate-700">{log.action}</span> • {log.entity}
                <span className="float-left text-slate-400">{log.createdAt.toISOString().slice(0, 16).replace('T', ' ')}</span>
              </div>
            ))}
            {auditLogs.length === 0 ? <p className="text-[10.5px] font-bold text-slate-400">لا توجد عمليات مسجلة بعد.</p> : null}
          </div>
        </section>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 text-[10px] font-bold leading-5 text-slate-400 shadow-sm">
        هذه اللوحة تعمل على قاعدة البيانات المحلية SQLite. لم يتم نشر أي تغيير على الموقع الرسمي أو قاعدة الإنتاج. المصادر التراثية وملفات الأساتذة موسومة كغير رسمية.
      </div>
    </div>
  );
}
