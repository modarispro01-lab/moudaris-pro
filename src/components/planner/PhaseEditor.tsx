'use client';

import {
  ArrowDown,
  ArrowUp,
  ClipboardCheck,
  Lightbulb,
  PenLine,
  Plus,
  Presentation,
  Timer,
  Trash2,
  Users,
  Wand2,
} from 'lucide-react';
import { PHASE_LABELS, PHASE_ORDER, phaseTotal, type Phase } from './types';
import { Badge, inputClass } from './ui';

const PHASE_ICONS: Record<string, typeof Lightbulb> = {
  PREPARATION: Lightbulb,
  MODELING: Presentation,
  GUIDED_PRACTICE: Users,
  INDEPENDENT_PRACTICE: PenLine,
  ASSESSMENT_REMEDIATION: ClipboardCheck,
};

const PHASE_COLORS: Record<string, string> = {
  PREPARATION: 'bg-sky-50 text-sky-700 border-sky-200',
  MODELING: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  GUIDED_PRACTICE: 'bg-teal-50 text-teal-700 border-teal-200',
  INDEPENDENT_PRACTICE: 'bg-amber-50 text-amber-700 border-amber-200',
  ASSESSMENT_REMEDIATION: 'bg-rose-50 text-rose-700 border-rose-200',
};

function weightsFor(count: number): number[] {
  if (count === 5) return [0.14, 0.24, 0.28, 0.18, 0.16];
  return Array.from({ length: count }, () => 1 / Math.max(1, count));
}

export function redistribute(phases: Phase[], total: number): Phase[] {
  const weights = weightsFor(phases.length);
  let allocated = 0;
  return phases.map((phase, index) => {
    const isLast = index === phases.length - 1;
    const minutes = isLast
      ? Math.max(5, total - allocated)
      : Math.max(5, Math.round(total * weights[index]));
    allocated += minutes;
    return { ...phase, durationMinutes: minutes };
  });
}

export default function PhaseEditor({
  phases,
  onChange,
  duration,
}: {
  phases: Phase[];
  onChange: (phases: Phase[]) => void;
  duration: number;
}) {
  const total = phaseTotal(phases);
  const difference = total - duration;

  const update = (index: number, patch: Partial<Phase>) => {
    onChange(phases.map((phase, current) => (current === index ? { ...phase, ...patch } : phase)));
  };

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= phases.length) return;
    const copy = phases.slice();
    [copy[index], copy[target]] = [copy[target], copy[index]];
    onChange(copy.map((phase, order) => ({ ...phase, order: order + 1 })));
  };

  const remove = (index: number) => {
    if (phases.length <= 1) return;
    onChange(phases.filter((_, current) => current !== index).map((phase, order) => ({ ...phase, order: order + 1 })));
  };

  const add = () => {
    const used = new Set(phases.map((phase) => phase.phase));
    const key = PHASE_ORDER.find((phase) => !used.has(phase)) || `CUSTOM_${phases.length + 1}`;
    onChange([
      ...phases,
      {
        phase: key,
        titleAr: PHASE_LABELS[key] || `مرحلة إضافية ${phases.length + 1}`,
        teacherActivity: '',
        learnerActivity: '',
        durationMinutes: 10,
        order: phases.length + 1,
        origin: 'MANUAL',
        notes: null,
      },
    ]);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-[11.5px] font-bold text-slate-600">
          <Timer className="h-4 w-4 text-primary" />
          مجموع المراحل: <span className="font-extrabold text-primary">{total} دقيقة</span>
          <span className="text-slate-300">/</span>
          <span>المدة المعلنة: {duration} دقيقة</span>
          {difference !== 0 ? (
            <Badge tone={difference > 0 ? 'red' : 'amber'}>
              {difference > 0 ? `زيادة ${difference} د` : `نقص ${Math.abs(difference)} د`}
            </Badge>
          ) : (
            <Badge tone="green">متوازن</Badge>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onChange(redistribute(phases, duration))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-primary/20 bg-white px-2.5 py-1.5 text-[11px] font-extrabold text-primary hover:bg-primary/5"
          >
            <Wand2 className="h-3.5 w-3.5" />
            مواءمة المدة
          </button>
          <button
            type="button"
            onClick={add}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-extrabold text-slate-600 hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" />
            إضافة مرحلة
          </button>
        </div>
      </div>

      {phases.map((phase, index) => {
        const Icon = PHASE_ICONS[phase.phase] || Lightbulb;
        return (
          <article
            key={`${phase.phase}-${index}`}
            className="rounded-xl border border-slate-200 bg-white shadow-sm transition hover:border-slate-300"
          >
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${PHASE_COLORS[phase.phase] || 'bg-slate-50 text-slate-600 border-slate-200'}`}>
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <input
                    value={phase.titleAr}
                    onChange={(event) => update(index, { titleAr: event.target.value })}
                    className="w-full min-w-[180px] border-0 bg-transparent p-0 text-[13px] font-extrabold text-slate-800 outline-none focus:text-primary"
                    aria-label={`عنوان المرحلة ${index + 1}`}
                  />
                  <p className="text-[10px] font-bold text-slate-400">
                    المرحلة {index + 1} {phase.origin === 'SOURCE' ? '— من المصدر' : phase.origin === 'MANUAL' ? '— تحرير يدوي' : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <label className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1">
                  <input
                    type="number"
                    min={0}
                    max={240}
                    value={phase.durationMinutes}
                    onChange={(event) => update(index, { durationMinutes: Number(event.target.value) })}
                    className="w-12 border-0 bg-transparent text-center text-xs font-extrabold text-primary outline-none"
                    aria-label="مدة المرحلة بالدقائق"
                  />
                  <span className="text-[10px] font-bold text-slate-400">د</span>
                </label>
                <button
                  type="button"
                  onClick={() => move(index, -1)}
                  disabled={index === 0}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-primary disabled:opacity-30"
                  aria-label="تحريك المرحلة للأعلى"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => move(index, 1)}
                  disabled={index === phases.length - 1}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-primary disabled:opacity-30"
                  aria-label="تحريك المرحلة للأسفل"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => remove(index)}
                  disabled={phases.length <= 1}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                  aria-label="حذف المرحلة"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </header>

            <div className="grid gap-3 p-3.5 md:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-[10.5px] font-extrabold text-slate-500">نشاط الأستاذ(ة)</span>
                <textarea
                  value={phase.teacherActivity}
                  onChange={(event) => update(index, { teacherActivity: event.target.value })}
                  rows={4}
                  placeholder="ماذا يفعل الأستاذ(ة) في هذه المرحلة؟"
                  className={`${inputClass} resize-y text-[12px] leading-6`}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[10.5px] font-extrabold text-slate-500">نشاط المتعلم(ة)</span>
                <textarea
                  value={phase.learnerActivity}
                  onChange={(event) => update(index, { learnerActivity: event.target.value })}
                  rows={4}
                  placeholder="ماذا يفعل المتعلم(ة) في هذه المرحلة؟"
                  className={`${inputClass} resize-y text-[12px] leading-6`}
                />
              </label>
            </div>
          </article>
        );
      })}
    </div>
  );
}
