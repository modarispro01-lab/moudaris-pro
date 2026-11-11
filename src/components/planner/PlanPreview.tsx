import { Badge } from './ui';
import {
  formatDate,
  STATUS_LABELS,
  VERIFICATION_LABELS,
  type Phase,
  type PlannerContext,
} from './types';

export type PreviewModel = {
  title: string;
  objective: string;
  competency: string;
  prerequisites: string;
  materials: string;
  assessment: string;
  remediation: string;
  notes: string;
  context: PlannerContext;
  levelName: string;
  subjectName: string;
  lessonNumber: number | null;
  pageRef: string | null;
  sourceTitle: string | null;
  verificationStatus: string | null;
  contentOrigin: 'SOURCE' | 'MANUAL';
  status: string;
  phases: Phase[];
};

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 border border-slate-200 bg-slate-50/70 px-1.5 py-1">
      <p className="text-[5.5px] font-bold text-slate-400">{label}</p>
      <p className="truncate text-[7px] font-extrabold text-slate-800">{value || '—'}</p>
    </div>
  );
}

export default function PlanPreview({ model }: { model: PreviewModel }) {
  const compact = model.context.template === 'compact';
  const warning =
    model.contentOrigin === 'MANUAL'
      ? 'مذكرة يدوية: الحقول الفارغة لم تُملأ آلياً.'
      : model.verificationStatus !== 'VERIFIED'
        ? `تنبيه: المصدر ${VERIFICATION_LABELS[model.verificationStatus || 'UNVERIFIED']} — يلزم التحقق قبل الاعتماد الرسمي.`
        : null;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100 p-3">
      <div className="mx-auto aspect-[210/297] w-full max-w-[390px] overflow-hidden rounded-sm bg-white shadow-lg ring-1 ring-slate-200">
        <div className="flex h-full flex-col">
          <div className="relative bg-primary px-3 pb-2 pt-3 text-white">
            <div className="absolute bottom-0 right-0 h-1 w-full bg-accent" />
            <p className="text-[10px] font-extrabold leading-4">المذكرة اليومية — التعليم الصريح</p>
            <p className="mt-0.5 text-[6.5px] font-bold text-white/70">
              {model.levelName} • {model.subjectName} • {model.context.academicYear}
            </p>
            <p className="absolute left-2 top-3 text-[6px] font-extrabold text-accent">Moudaris Pro</p>
          </div>

          <div className="flex-1 overflow-hidden px-2.5 py-2">
            <div className={`grid gap-[3px] ${compact ? 'grid-cols-2' : 'grid-cols-3'}`}>
              <Meta label="الأستاذ(ة)" value={model.context.teacherName} />
              <Meta label="المؤسسة" value={model.context.schoolName} />
              <Meta label="المديرية" value={model.context.directorateName} />
              <Meta label="المستوى" value={model.levelName} />
              <Meta label="المادة" value={model.subjectName} />
              <Meta label="المسار" value={model.context.pathway} />
              <Meta label="الأسبوع / الحصة" value={`${model.context.weekNumber || '—'} / ${model.context.sessionNumber || '—'}`} />
              <Meta label="التاريخ" value={formatDate(model.context.planDate)} />
              <Meta label="المدة" value={`${model.context.durationMinutes} د`} />
            </div>

            <div className="mt-2 border-b border-slate-200 pb-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[9px] font-extrabold leading-4 text-primary">{model.title || 'عنوان المذكرة'}</p>
                <Badge tone={model.contentOrigin === 'MANUAL' ? 'amber' : 'blue'} className="!px-1.5 !text-[5.5px]">
                  {model.contentOrigin === 'MANUAL' ? 'يدوي' : 'من المقرر'}
                </Badge>
              </div>
              <p className="mt-1 text-[6px] leading-3 text-slate-600">
                <span className="font-extrabold text-slate-400">الهدف: </span>
                {model.objective || 'غير محدد في المصدر'}
              </p>
              {!compact ? (
                <p className="mt-0.5 text-[6px] leading-3 text-slate-600">
                  <span className="font-extrabold text-slate-400">الوسائل: </span>
                  {model.materials || 'غير محددة في المصدر'}
                </p>
              ) : null}
            </div>

            {compact ? (
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                {model.phases.map((phase, index) => (
                  <div key={`${phase.phase}-${index}`} className="rounded border border-slate-200 p-1">
                    <div className="flex items-center justify-between gap-1">
                      <p className="truncate text-[6px] font-extrabold text-secondary">{phase.titleAr}</p>
                      <span className="shrink-0 text-[5px] font-bold text-slate-400">{phase.durationMinutes}د</span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[5px] leading-[7px] text-slate-500">{phase.teacherActivity || '—'}</p>
                    <p className="mt-0.5 line-clamp-2 text-[5px] leading-[7px] text-slate-400">{phase.learnerActivity || '—'}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-1.5 overflow-hidden rounded border border-slate-200">
                <div className="grid grid-cols-[16%_8%_38%_38%] bg-primary text-[5.5px] font-extrabold text-white">
                  <span className="px-1 py-1 text-right">المرحلة</span>
                  <span className="px-1 py-1 text-right">المدة</span>
                  <span className="px-1 py-1 text-right">نشاط الأستاذ(ة)</span>
                  <span className="px-1 py-1 text-right">نشاط المتعلم(ة)</span>
                </div>
                {model.phases.map((phase, index) => (
                  <div
                    key={`${phase.phase}-${index}`}
                    className={`grid grid-cols-[16%_8%_38%_38%] border-t border-slate-100 text-[5px] leading-[7px] ${index % 2 ? 'bg-slate-50/60' : 'bg-white'}`}
                  >
                    <span className="px-1 py-1 font-extrabold text-slate-700">{phase.titleAr}</span>
                    <span className="px-1 py-1 font-bold text-slate-500">{phase.durationMinutes}د</span>
                    <span className="line-clamp-4 px-1 py-1 text-slate-600">{phase.teacherActivity || '—'}</span>
                    <span className="line-clamp-4 px-1 py-1 text-slate-600">{phase.learnerActivity || '—'}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-1.5 grid gap-1 text-[5.5px] leading-3 text-slate-600">
              <p><span className="font-extrabold text-slate-400">التقويم: </span>{model.assessment || 'يُستكمل من طرف الأستاذ(ة).'}</p>
              <p><span className="font-extrabold text-slate-400">المعالجة: </span>{model.remediation || 'يُستكمل من طرف الأستاذ(ة).'}</p>
            </div>

            {warning ? (
              <p className="mt-1.5 rounded border border-amber-200 bg-amber-50 px-1.5 py-1 text-[5.5px] font-bold leading-3 text-amber-800">
                {warning}
              </p>
            ) : null}
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 px-2.5 py-1 text-[5px] font-bold text-slate-400">
            <span>Moudaris Pro</span>
            <span>{STATUS_LABELS[model.status] || model.status}</span>
            <span>{model.lessonNumber ? `الدرس ${model.lessonNumber}` : 'مذكرة حرة'}</span>
          </div>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[10px] font-bold text-slate-500">
        <span>معاينة تقريبية — ملف PDF النهائي بدقة A4</span>
        <span className="rounded-full bg-white px-2 py-0.5 ring-1 ring-slate-200">
          {compact ? 'قالب مكثّف' : 'قالب رسمي'}
        </span>
      </div>
    </div>
  );
}
