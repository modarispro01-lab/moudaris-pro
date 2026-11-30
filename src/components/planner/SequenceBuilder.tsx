'use client';

import { CalendarRange, CheckSquare, Layers, ListChecks, Sparkles, Square } from 'lucide-react';
import type { Catalog, Lesson, PlannerContext } from './types';
import { Badge, Field, Notice, Spinner, inputClass, selectClass } from './ui';

export type SequenceSettings = {
  startDate: string;
  spacingDays: number;
  sameDay: boolean;
  sessionStart: number;
  weekStart: number;
};

export default function SequenceBuilder({
  catalog,
  context,
  lessons,
  loading,
  selectedIds,
  settings,
  busy,
  onContextChange,
  onSelectedChange,
  onSettingsChange,
  onCreate,
}: {
  catalog: Catalog | null;
  context: PlannerContext;
  lessons: Lesson[];
  loading: boolean;
  selectedIds: string[];
  settings: SequenceSettings;
  busy: boolean;
  onContextChange: (patch: Partial<PlannerContext>) => void;
  onSelectedChange: (ids: string[]) => void;
  onSettingsChange: (settings: SequenceSettings) => void;
  onCreate: () => void;
}) {
  const toggle = (id: string) => {
    onSelectedChange(
      selectedIds.includes(id) ? selectedIds.filter((value) => value !== id) : [...selectedIds, id],
    );
  };

  const pathways = (catalog?.pathways || []).filter(
    (row) => row.levelId === context.levelId && row.subjectId === context.subjectId,
  );

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-[15px] font-extrabold text-primary">
                <CalendarRange className="h-5 w-5" /> توليد سلسلة حصص
              </h2>
              <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
                اختر الدروس بالترتيب. يبني المحرك مذكرة كاملة لكل درس مع المراحل الخمس، ويحسب الأسبوع والحصة والتاريخ بشكل حتمي.
              </p>
            </div>
            <Badge tone="blue"><Sparkles className="h-3 w-3" /> {selectedIds.length} درساً محدداً</Badge>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Field label="المستوى">
              <select
                value={context.levelId}
                onChange={(event) => onContextChange({ levelId: Number(event.target.value) || '', pathway: '' })}
                className={selectClass}
              >
                <option value="">اختر المستوى</option>
                {catalog?.levels.map((level) => (
                  <option key={level.id} value={level.id}>{level.name}</option>
                ))}
              </select>
            </Field>
            <Field label="المادة">
              <select
                value={context.subjectId}
                onChange={(event) => onContextChange({ subjectId: Number(event.target.value) || '', pathway: '' })}
                className={selectClass}
              >
                <option value="">اختر المادة</option>
                {catalog?.subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>{subject.name}</option>
                ))}
              </select>
            </Field>
            <Field label="المسار">
              <select
                value={context.pathway}
                onChange={(event) => onContextChange({ pathway: event.target.value })}
                className={selectClass}
                disabled={pathways.length === 0}
              >
                <option value="">كل المسارات</option>
                {pathways.map((row) => (
                  <option key={row.pathway} value={row.pathway}>{row.pathway}</option>
                ))}
              </select>
            </Field>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
              <ListChecks className="h-4 w-4 text-secondary" /> دروس السلسلة
            </h3>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onSelectedChange(lessons.map((lesson) => lesson.id))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10.5px] font-extrabold text-slate-600 hover:bg-slate-50"
              >
                <CheckSquare className="h-3.5 w-3.5" /> تحديد الكل
              </button>
              <button
                type="button"
                onClick={() => onSelectedChange([])}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10.5px] font-extrabold text-slate-600 hover:bg-slate-50"
              >
                <Square className="h-3.5 w-3.5" /> إلغاء
              </button>
            </div>
          </div>

          <div className="max-h-[480px] overflow-y-auto p-3">
            {loading ? (
              <div className="p-4"><Spinner label="جارٍ تحميل الدروس…" /></div>
            ) : lessons.length === 0 ? (
              <Notice tone="warning" title="لا توجد دروس لهذه التركيبة">
                اختر مستوى ومادة متاحين. إن كانت التركيبة غير محمّلة فلا يمكن توليد سلسلة آلياً، ويمكنك إنشاء مذكرات يدوية من تبويب «المخطط».
              </Notice>
            ) : (
              <ul className="space-y-2">
                {lessons.map((lesson) => {
                  const selected = selectedIds.includes(lesson.id);
                  return (
                    <li key={lesson.id}>
                      <button
                        type="button"
                        onClick={() => toggle(lesson.id)}
                        className={`flex w-full items-start gap-3 rounded-xl border p-3 text-right transition ${
                          selected ? 'border-primary bg-primary/5' : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border ${selected ? 'border-primary bg-primary text-white' : 'border-slate-300 bg-white'}`}>
                          {selected ? '✓' : ''}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <Badge tone="slate">الدرس {lesson.lessonNumber}</Badge>
                            {lesson.unit ? <Badge tone="blue">{lesson.unit.title}</Badge> : null}
                          </span>
                          <span className="mt-1 block text-[12.5px] font-extrabold leading-5 text-slate-800">{lesson.title}</span>
                          <span className="mt-0.5 block text-[10.5px] font-bold text-slate-400">
                            {lesson.pathway} • {lesson.phases.length} مراحل • {lesson.durationMinutes} د
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>

      <aside className="space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-primary">
            <Layers className="h-4 w-4" /> إعدادات السلسلة
          </h3>
          <div className="mt-4 space-y-3">
            <Field label="تاريخ أول حصة">
              <input
                type="date"
                value={settings.startDate}
                onChange={(event) => onSettingsChange({ ...settings, startDate: event.target.value })}
                className={inputClass}
              />
            </Field>
            <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[11.5px] font-bold text-slate-700">
              <input
                type="checkbox"
                checked={settings.sameDay}
                onChange={(event) => onSettingsChange({ ...settings, sameDay: event.target.checked })}
                className="h-4 w-4 accent-primary"
              />
              كل الحصص في نفس اليوم
            </label>
            <div className="grid grid-cols-2 gap-2">
              <Field label="الفاصل بالأيام">
                <input
                  type="number"
                  min={0}
                  max={14}
                  value={settings.spacingDays}
                  disabled={settings.sameDay}
                  onChange={(event) => onSettingsChange({ ...settings, spacingDays: Number(event.target.value) })}
                  className={inputClass}
                />
              </Field>
              <Field label="بداية الترقيم">
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={settings.sessionStart}
                  onChange={(event) => onSettingsChange({ ...settings, sessionStart: Number(event.target.value) })}
                  className={inputClass}
                />
              </Field>
            </div>
            <Field label="أسبوع البداية">
              <input
                type="number"
                min={1}
                max={40}
                value={settings.weekStart}
                onChange={(event) => onSettingsChange({ ...settings, weekStart: Number(event.target.value) })}
                className={inputClass}
              />
            </Field>
          </div>

          <button
            type="button"
            onClick={onCreate}
            disabled={busy || selectedIds.length === 0 || !context.levelId || !context.subjectId}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-secondary px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-secondary/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? <Spinner label="جارٍ التوليد…" /> : <><Sparkles className="h-4 w-4" /> توليد {selectedIds.length || ''} مذكرة</>}
          </button>
          <p className="mt-2 text-center text-[10px] font-bold leading-4 text-slate-400">
            كل مذكرة تُحفظ منفصلة ويمكن تعديلها لاحقاً. لا يُنشأ أي محتوى غير موجود في الدرس.
          </p>
        </div>
      </aside>
    </div>
  );
}
