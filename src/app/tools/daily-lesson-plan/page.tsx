import type { Metadata } from 'next';
import Link from 'next/link';
import { ExternalLink, ShieldCheck } from 'lucide-react';
import PlannerWorkspace from '@/components/planner/PlannerWorkspace';

export const metadata: Metadata = {
  title: 'المذكرة اليومية وفق التعليم الصريح 2026/2027',
  description:
    'مخطط يومي عربي كامل: اختر المستوى والمادة والدرس، عدّل مراحل التعليم الصريح، احفظ المذكرة، اطبعها أو صدّرها PDF بصيغة A4. محرك حتمي من قاعدة بيانات الدروس دون اختلاق محتوى.',
  keywords: [
    'المذكرة اليومية',
    'التعليم الصريح',
    'جذاذة الدرس',
    'المستوى الابتدائي',
    'المغرب',
    'PDF عربي',
    'Modaris Pro',
  ],
  alternates: { canonical: '/tools/daily-lesson-plan' },
  openGraph: {
    title: 'المذكرة اليومية وفق التعليم الصريح | Modaris Pro',
    description:
      'مولّد مذكرات يومية عربي RTL: مراحل التعليم الصريح الخمس، تحرير كامل، طباعة A4 وقالبان PDF.',
    url: 'https://modarispro.com/tools/daily-lesson-plan',
    type: 'website',
    locale: 'ar_MA',
  },
};

export default function DailyLessonPlanPage() {
  return (
    <div className="bg-slate-50">
      <PlannerWorkspace />
      <div className="mx-auto max-w-7xl px-4 pb-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-[11px] font-bold text-slate-500 shadow-sm">
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-secondary" />
            النسخة الجديدة تعمل من قاعدة بيانات الدروس المحلية. المصادر التراثية موسومة بوضوح وليست وثائق رسمية.
          </span>
          <Link
            href="/apps/moudhira.html?v=7.3"
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-[10.5px] font-extrabold text-primary hover:bg-slate-50"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            فتح النسخة القديمة (Standalone)
          </Link>
        </div>
      </div>
    </div>
  );
}
