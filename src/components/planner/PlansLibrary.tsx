'use client';

import {
  Archive,
  CalendarDays,
  Copy,
  Eye,
  FileDown,
  FileText,
  Filter,
  Printer,
  Search,
  Trash2,
} from 'lucide-react';
import {
  formatDate,
  STATUS_LABELS,
  statusClass,
  type Plan,
} from './types';
import { Badge, EmptyState, Spinner, inputClass, selectClass } from './ui';

export type LibraryFilters = {
  q: string;
  status: string;
  levelId: string;
  subjectId: string;
};

export default function PlansLibrary({
  plans,
  total,
  loading,
  filters,
  levels,
  subjects,
  onFiltersChange,
  onApply,
  onOpen,
  onDuplicate,
  onDelete,
  onPrint,
  onPdf,
}: {
  plans: Plan[];
  total: number;
  loading: boolean;
  filters: LibraryFilters;
  levels: Array<{ id: number; name: string }>;
  subjects: Array<{ id: number; name: string }>;
  onFiltersChange: (filters: LibraryFilters) => void;
  onApply: () => void;
  onOpen: (plan: Plan) => void;
  onDuplicate: (plan: Plan) => void;
  onDelete: (plan: Plan) => void;
  onPrint: (plan: Plan) => void;
  onPdf: (plan: Plan, template: 'formal' | 'compact') => void;
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-2.5 md:grid-cols-[minmax(0,1fr)_160px_150px_150px_auto]">
          <label className="relative block">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={filters.q}
              onChange={(event) => onFiltersChange({ ...filters, q: event.target.value })}
              onKeyDown={(event) => {
                if (event.key === 'Enter') onApply();
              }}
              placeholder="ابحث بعنوان المذكرة، الهدف، المؤسسة…"
              className={`${inputClass} pr-9`}
            />
          </label>
          <select
            value={filters.status}
            onChange={(event) => onFiltersChange({ ...filters, status: event.target.value })}
            className={selectClass}
            aria-label="تصفية حسب الحالة"
          >
            <option value="">كل الحالات</option>
            <option value="DRAFT">مسودة</option>
            <option value="VALIDATED">مصادق عليها</option>
            <option value="ARCHIVED">مؤرشفة</option>
          </select>
          <select
            value={filters.levelId}
            onChange={(event) => onFiltersChange({ ...filters, levelId: event.target.value })}
            className={selectClass}
            aria-label="تصفية حسب المستوى"
          >
            <option value="">كل المستويات</option>
            {levels.map((level) => (
              <option key={level.id} value={level.id}>{level.name}</option>
            ))}
          </select>
          <select
            value={filters.subjectId}
            onChange={(event) => onFiltersChange({ ...filters, subjectId: event.target.value })}
            className={selectClass}
            aria-label="تصفية حسب المادة"
          >
            <option value="">كل المواد</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>{subject.name}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={onApply}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-extrabold text-white hover:bg-primary/90"
          >
            <Filter className="h-4 w-4" />
            تصفية
          </button>
        </div>
        <div className="mt-2 flex items-center justify-between text-[11px] font-bold text-slate-500">
          <span>{loading ? <Spinner label="جارٍ تحميل المذكرات…" /> : `${plans.length} من ${total} مذكرة`}</span>
          <span className="inline-flex items-center gap-1 text-slate-400">
            <Archive className="h-3.5 w-3.5" />
            مذكرات محفوظة على هذا الجهاز فقط
          </span>
        </div>
      </div>

      {!loading && plans.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="لا توجد مذكرات مطابقة"
          description="أنشئ مذكرتك الأولى من تبويب «المخطط»، أو غيّر معايير التصفية."
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {plans.map((plan) => (
            <article key={plan.id} className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={plan.status === 'VALIDATED' ? 'green' : plan.status === 'ARCHIVED' ? 'slate' : 'amber'}>
                      {STATUS_LABELS[plan.status] || plan.status}
                    </Badge>
                    <Badge tone={plan.contentOrigin === 'MANUAL' ? 'amber' : 'blue'}>
                      {plan.contentOrigin === 'MANUAL' ? 'يدوي' : 'من المقرر'}
                    </Badge>
                  </div>
                  <h3 className="mt-2 line-clamp-2 text-[14px] font-extrabold leading-5 text-slate-800">{plan.title}</h3>
                  <p className="mt-1 text-[11px] font-bold text-slate-500">{plan.level.name} • {plan.subject.name}</p>
                </div>
                <span className={`shrink-0 rounded-lg border px-2 py-1 text-[10px] font-extrabold ${statusClass(plan.status)}`}>
                  {plan.lessonNumber ? `د${plan.lessonNumber}` : 'حر'}
                </span>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] font-bold text-slate-400">
                <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{formatDate(plan.planDate)}</span>
                <span>{plan.phases.length} مراحل</span>
                <span>{plan.durationMinutes} د</span>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => onOpen(plan)} className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-[10.5px] font-extrabold text-white hover:bg-primary/90">
                  <Eye className="h-3.5 w-3.5" /> فتح
                </button>
                <button type="button" onClick={() => onPrint(plan)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10.5px] font-extrabold text-slate-600 hover:bg-slate-50">
                  <Printer className="h-3.5 w-3.5" /> طباعة
                </button>
                <button type="button" onClick={() => onPdf(plan, 'formal')} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10.5px] font-extrabold text-slate-600 hover:bg-slate-50">
                  <FileDown className="h-3.5 w-3.5" /> PDF
                </button>
                <button type="button" onClick={() => onPdf(plan, 'compact')} className="rounded-lg border border-slate-200 px-2 py-1.5 text-[10px] font-extrabold text-slate-500 hover:bg-slate-50" title="قالب مكثّف">
                  مكثّف
                </button>
                <button type="button" onClick={() => onDuplicate(plan)} className="ml-auto rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-primary" title="نسخ المذكرة">
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => onDelete(plan)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="حذف المذكرة">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
