import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2 } from 'lucide-react';

export const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:bg-slate-50 disabled:text-slate-400';

export const selectClass = `${inputClass} appearance-none`;

export function Field({
  label,
  hint,
  required,
  children,
  className = '',
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 flex items-center gap-1 text-[12px] font-extrabold text-slate-700">
        {label}
        {required ? <span className="text-rose-500">*</span> : null}
      </span>
      {children}
      {hint ? <span className="mt-1 block text-[10.5px] leading-4 text-slate-400">{hint}</span> : null}
    </label>
  );
}

export function SectionCard({
  step,
  title,
  description,
  action,
  children,
  id,
}: {
  step?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div className="flex items-start gap-3">
          {step ? (
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary text-xs font-extrabold text-white">
              {step}
            </span>
          ) : null}
          <div>
            <h2 className="text-[15px] font-extrabold text-primary">{title}</h2>
            {description ? <p className="mt-0.5 text-[11.5px] leading-5 text-slate-500">{description}</p> : null}
          </div>
        </div>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

export function Badge({
  children,
  tone = 'slate',
  className = '',
}: {
  children: ReactNode;
  tone?: 'slate' | 'green' | 'amber' | 'red' | 'blue' | 'gold';
  className?: string;
}) {
  const tones: Record<string, string> = {
    slate: 'bg-slate-100 text-slate-600 border-slate-200',
    green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    red: 'bg-rose-50 text-rose-700 border-rose-200',
    blue: 'bg-sky-50 text-sky-700 border-sky-200',
    gold: 'bg-amber-400/15 text-amber-200 border-amber-300/30',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-extrabold ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Notice({
  tone = 'info',
  title,
  children,
  action,
}: {
  tone?: 'info' | 'warning' | 'success' | 'danger';
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  const config = {
    info: { icon: Info, box: 'border-sky-200 bg-sky-50 text-sky-900', iconColor: 'text-sky-600' },
    warning: {
      icon: AlertTriangle,
      box: 'border-amber-200 bg-amber-50 text-amber-900',
      iconColor: 'text-amber-600',
    },
    success: {
      icon: CheckCircle2,
      box: 'border-emerald-200 bg-emerald-50 text-emerald-900',
      iconColor: 'text-emerald-600',
    },
    danger: {
      icon: AlertTriangle,
      box: 'border-rose-200 bg-rose-50 text-rose-900',
      iconColor: 'text-rose-600',
    },
  }[tone];
  const Icon = config.icon;
  return (
    <div className={`rounded-xl border px-4 py-3 ${config.box}`}>
      <div className="flex items-start gap-2.5">
        <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${config.iconColor}`} />
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-extrabold">{title}</p>
          {children ? <div className="mt-1 text-[11.5px] leading-5 opacity-90">{children}</div> : null}
          {action ? <div className="mt-2">{action}</div> : null}
        </div>
      </div>
    </div>
  );
}

export function Spinner({ label = 'جارٍ التحميل…' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-500">
      <Loader2 className="h-4 w-4 animate-spin" />
      {label}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-8 text-center">
      <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-400 shadow-sm">
        {icon}
      </div>
      <p className="text-sm font-extrabold text-slate-700">{title}</p>
      {description ? <p className="mx-auto mt-1 max-w-md text-[11.5px] leading-5 text-slate-500">{description}</p> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

export function Stat({ value, label, tone = 'primary' }: { value: string | number; label: string; tone?: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/10 px-3 py-2.5 backdrop-blur-sm">
      <p className={`text-xl font-extrabold ${tone === 'gold' ? 'text-accent' : 'text-white'}`}>{value}</p>
      <p className="text-[10px] font-bold text-white/60">{label}</p>
    </div>
  );
}
