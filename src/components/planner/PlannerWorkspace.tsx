'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpenCheck,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Database,
  FileDown,
  FileText,
  Layers3,
  Library,
  Loader2,
  PenLine,
  Printer,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { buildManualPhases } from '@/lib/pedagogy/explicitInstruction';
import PlanPreview, { type PreviewModel } from './PlanPreview';
import PlansLibrary, { type LibraryFilters } from './PlansLibrary';
import SequenceBuilder, { type SequenceSettings } from './SequenceBuilder';
import PhaseEditor, { redistribute } from './PhaseEditor';
import {
  todayIso,
  VERIFICATION_LABELS,
  verificationClass,
  type Catalog,
  type Lesson,
  type LessonResponse,
  type ManualFields,
  type Phase,
  type Plan,
  type PlannerContext,
  type PlansResponse,
} from './types';
import {
  Badge,
  EmptyState,
  Field,
  Notice,
  SectionCard,
  Spinner,
  Stat,
  inputClass,
  selectClass,
} from './ui';

type Tab = 'build' | 'library' | 'sequence';
type Message = { tone: 'info' | 'success' | 'warning' | 'danger'; title: string; text?: string };

const EMPTY_MANUAL: ManualFields = {
  title: '',
  objective: '',
  competency: '',
  prerequisites: '',
  materials: '',
  assessment: '',
  remediation: '',
  lessonNumber: '',
};

function initialContext(): PlannerContext {
  return {
    academicYear: '2026/2027',
    regionName: '',
    directorateName: '',
    schoolName: '',
    teacherName: '',
    levelId: '',
    subjectId: '',
    pathway: '',
    weekNumber: '',
    sessionNumber: '',
    // Kept empty during SSR so server and client markup match; the local
    // calendar day is filled in the client bootstrap effect below.
    planDate: '',
    durationMinutes: 60,
    template: 'formal',
    notes: '',
  };
}

function clonePhases(phases: Phase[]): Phase[] {
  return phases.map((phase, index) => ({ ...phase, order: index + 1 }));
}

function manualFromLesson(lesson: Lesson): ManualFields {
  return {
    title: lesson.title,
    objective: lesson.objective || '',
    competency: lesson.competency || '',
    prerequisites: lesson.prerequisites || '',
    materials: lesson.materials || '',
    assessment: '',
    remediation: '',
    lessonNumber: lesson.lessonNumber,
  };
}

function manualFromPlan(plan: Plan): ManualFields {
  return {
    title: plan.title,
    objective: plan.objective || '',
    competency: plan.competency || '',
    prerequisites: plan.prerequisites || '',
    materials: plan.materials || '',
    assessment: plan.assessment || '',
    remediation: plan.remediation || '',
    lessonNumber: plan.lessonNumber || '',
  };
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
  });
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  if (!response.ok) {
    const message =
      body && typeof body === 'object' && 'error' in body
        ? String((body as { error: unknown }).error)
        : `فشل الطلب (${response.status})`;
    throw new Error(message);
  }
  return body as T;
}

function planToContext(plan: Plan): PlannerContext {
  return {
    academicYear: plan.academicYear,
    regionName: plan.regionName || '',
    directorateName: plan.directorateName || '',
    schoolName: plan.schoolName || '',
    teacherName: plan.teacherName || '',
    levelId: plan.levelId,
    subjectId: plan.subjectId,
    pathway: plan.pathway || '',
    weekNumber: plan.weekNumber ?? '',
    sessionNumber: plan.sessionNumber ?? '',
    planDate: plan.planDate,
    durationMinutes: plan.durationMinutes,
    template: plan.template === 'compact' ? 'compact' : 'formal',
    notes: plan.notes || '',
  };
}

export default function PlannerWorkspace() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [context, setContext] = useState<PlannerContext>(initialContext);
  const [mode, setMode] = useState<'lesson' | 'manual'>('lesson');
  const [manual, setManual] = useState<ManualFields>(EMPTY_MANUAL);
  const [phases, setPhases] = useState<Phase[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [pathways, setPathways] = useState<string[]>([]);
  const [lessonMessage, setLessonMessage] = useState<string | null>(null);
  const [lessonLoading, setLessonLoading] = useState(false);
  const [selectedLessonId, setSelectedLessonId] = useState('');
  const [lessonSearch, setLessonSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [currentPlan, setCurrentPlan] = useState<Plan | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [plansTotal, setPlansTotal] = useState(0);
  const [plansLoading, setPlansLoading] = useState(false);
  const [filters, setFilters] = useState<LibraryFilters>({ q: '', status: '', levelId: '', subjectId: '' });
  const [tab, setTab] = useState<Tab>('build');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [selectedSequenceIds, setSelectedSequenceIds] = useState<string[]>([]);
  const [sequenceSettings, setSequenceSettings] = useState<SequenceSettings>({
    startDate: todayIso(),
    spacingDays: 1,
    sameDay: false,
    sessionStart: 1,
    weekStart: 1,
  });

  const currentPlanRef = useRef<Plan | null>(null);
  const selectedLessonIdRef = useRef('');
  const modeRef = useRef<'lesson' | 'manual'>('lesson');
  const lessonsRequestRef = useRef(0);
  const bootstrappedRef = useRef(false);

  const setPlan = useCallback((plan: Plan | null) => {
    currentPlanRef.current = plan;
    setCurrentPlan(plan);
  }, []);

  const setSelected = useCallback((id: string) => {
    selectedLessonIdRef.current = id;
    setSelectedLessonId(id);
  }, []);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  const loadPlans = useCallback(
    async (nextFilters?: LibraryFilters) => {
      const active = nextFilters ?? filters;
      setPlansLoading(true);
      try {
        const params = new URLSearchParams();
        if (active.q) params.set('q', active.q);
        if (active.status) params.set('status', active.status);
        if (active.levelId) params.set('levelId', active.levelId);
        if (active.subjectId) params.set('subjectId', active.subjectId);
        params.set('limit', '60');
        const data = await api<PlansResponse>(`/api/plans?${params.toString()}`);
        setPlans(data.plans);
        setPlansTotal(data.total);
      } catch (error) {
        setMessage({ tone: 'danger', title: 'تعذر تحميل المذكرات', text: (error as Error).message });
      } finally {
        setPlansLoading(false);
      }
    },
    [filters],
  );

  useEffect(() => {
    if (bootstrappedRef.current) return;
    bootstrappedRef.current = true;
    (async () => {
      try {
        const data = await api<Catalog>('/api/catalog');
        setCatalog(data);
        const activeYear = data.academicYears.find((year) => year.isActive)?.label || '2026/2027';
        // Start on a combination that actually has lessons instead of an empty
        // first level/subject pair. Missing combinations remain reachable and
        // keep their explicit "no fabricated content" message.
        const firstAvailable = data.counts.find((entry) => entry.count > 0);
        setContext((previous) => {
          const chosenLevel = previous.levelId || firstAvailable?.levelId || data.levels[0]?.id || '';
          const chosenSubject =
            previous.subjectId ||
            data.counts.find((entry) => entry.levelId === chosenLevel && entry.count > 0)?.subjectId ||
            data.subjects[0]?.id ||
            '';
          return {
            ...previous,
            academicYear: data.preferences?.academicYear || activeYear,
            regionName: data.preferences?.regionName || '',
            directorateName: data.preferences?.directorateName || '',
            schoolName: data.preferences?.schoolName || '',
            teacherName: data.preferences?.fullName || '',
            template: data.preferences?.defaultTemplate === 'compact' ? 'compact' : 'formal',
            durationMinutes: data.preferences?.defaultDuration || 60,
            planDate: previous.planDate || todayIso(),
            levelId: chosenLevel,
            subjectId: chosenSubject,
          };
        });
        await loadPlans({ q: '', status: '', levelId: '', subjectId: '' });
      } catch (error) {
        setMessage({ tone: 'danger', title: 'تعذر تهيئة المخطط', text: (error as Error).message });
      }
    })();
  }, [loadPlans]);

  const applyLesson = useCallback(
    (lesson: Lesson) => {
      setPlan(null);
      setMode('lesson');
      modeRef.current = 'lesson';
      setSelected(lesson.id);
      setManual(manualFromLesson(lesson));
      setPhases(
        lesson.phases.length
          ? clonePhases(lesson.phases)
          : buildManualPhases(lesson.durationMinutes).map((phase) => ({ ...phase })),
      );
      setContext((previous) => ({
        ...previous,
        pathway: lesson.pathway || previous.pathway,
        durationMinutes: lesson.durationMinutes || previous.durationMinutes,
      }));
    },
    [setPlan, setSelected],
  );

  useEffect(() => {
    if (!context.levelId || !context.subjectId) return;
    const requestId = ++lessonsRequestRef.current;
    (async () => {
      setLessonLoading(true);
      try {
        const params = new URLSearchParams({
          levelId: String(context.levelId),
          subjectId: String(context.subjectId),
          limit: '150',
        });
        if (context.pathway) params.set('pathway', context.pathway);
        if (appliedSearch) params.set('q', appliedSearch);
        const data = await api<LessonResponse>(`/api/lessons?${params.toString()}`);
        if (requestId !== lessonsRequestRef.current) return;
        setLessons(data.lessons);
        setPathways(data.pathways);
        setLessonMessage(data.message);
        setSelectedSequenceIds((previous) =>
          previous.filter((id) => data.lessons.some((lesson) => lesson.id === id)),
        );

        if (data.lessons.length === 0) {
          if (!currentPlanRef.current) {
            setSelected('');
            setPhases([]);
            setManual(EMPTY_MANUAL);
          }
          return;
        }

        const stillThere = data.lessons.find((lesson) => lesson.id === selectedLessonIdRef.current);
        if (currentPlanRef.current) return;
        if (!stillThere) applyLesson(data.lessons[0]);
      } catch (error) {
        if (requestId === lessonsRequestRef.current) {
          setMessage({ tone: 'danger', title: 'تعذر تحميل الدروس', text: (error as Error).message });
        }
      } finally {
        if (requestId === lessonsRequestRef.current) setLessonLoading(false);
      }
    })();
  }, [context.levelId, context.subjectId, context.pathway, appliedSearch, applyLesson, setSelected]);

  const patchContext = (patch: Partial<PlannerContext>) => {
    setContext((previous) => ({ ...previous, ...patch }));
    const changesCombo =
      patch.levelId !== undefined || patch.subjectId !== undefined || patch.pathway !== undefined;
    if (changesCombo) {
      setPlan(null);
      if (patch.levelId !== undefined || patch.subjectId !== undefined) {
        setSelected('');
        setPhases([]);
        setManual(EMPTY_MANUAL);
        setLessons([]);
        setPathways([]);
      }
    }
  };

  const startManual = () => {
    const level = catalog?.levels.find((item) => item.id === context.levelId)?.name || '';
    const subject = catalog?.subjects.find((item) => item.id === context.subjectId)?.name || '';
    setPlan(null);
    setSelected('');
    setMode('manual');
    modeRef.current = 'manual';
    setManual({
      ...EMPTY_MANUAL,
      title: `مذكرة يدوية — ${level} — ${subject}`.trim(),
    });
    setPhases(buildManualPhases(context.durationMinutes).map((phase) => ({ ...phase })));
    setMessage({
      tone: 'info',
      title: 'وضع المذكرة اليدوية',
      text: 'لم نخترع أي محتوى. املأ بطاقة الدرس والمراحل بنفسك، أو اختر درساً من المقرر.',
    });
  };

  const openPlan = (plan: Plan) => {
    setPlan(plan);
    setMode(plan.lessonId ? 'lesson' : 'manual');
    modeRef.current = plan.lessonId ? 'lesson' : 'manual';
    setContext(planToContext(plan));
    setManual(manualFromPlan(plan));
    setPhases(clonePhases(plan.phases));
    setSelected(plan.lessonId || '');
    setTab('build');
    setMessage({
      tone: 'info',
      title: 'تم فتح المذكرة',
      text: `النسخة ${plan.version} — أي تعديل سيُحفظ كمراجعة جديدة.`,
    });
    setTimeout(() => document.getElementById('planner-builder')?.scrollIntoView({ behavior: 'smooth' }), 50);
  };

  const resetForm = () => {
    const preferences = catalog?.preferences;
    const activeYear = catalog?.academicYears.find((year) => year.isActive)?.label || '2026/2027';
    const firstAvailable = catalog?.counts.find((entry) => entry.count > 0);
    const fallbackLevel = firstAvailable?.levelId || catalog?.levels[0]?.id || '';
    const fallbackSubject =
      catalog?.counts.find((entry) => entry.levelId === fallbackLevel && entry.count > 0)?.subjectId ||
      catalog?.subjects[0]?.id ||
      '';
    setPlan(null);
    setSelected('');
    setMode('lesson');
    modeRef.current = 'lesson';
    setManual(EMPTY_MANUAL);
    setPhases([]);
    setContext({
      ...initialContext(),
      academicYear: preferences?.academicYear || activeYear,
      regionName: preferences?.regionName || '',
      directorateName: preferences?.directorateName || '',
      schoolName: preferences?.schoolName || '',
      teacherName: preferences?.fullName || '',
      template: preferences?.defaultTemplate === 'compact' ? 'compact' : 'formal',
      durationMinutes: preferences?.defaultDuration || 60,
      levelId: fallbackLevel,
      subjectId: fallbackSubject,
    });
    setMessage({ tone: 'info', title: 'تمت إعادة تعيين الحقول', text: 'اختر درساً جديداً أو ابدأ مذكرة يدوية.' });
  };

  const buildPayload = () => {
    const numericLevel = Number(context.levelId);
    const numericSubject = Number(context.subjectId);
    if (!numericLevel || !numericSubject) throw new Error('اختر المستوى والمادة أولاً.');
    if (!context.planDate) throw new Error('حدد تاريخ المذكرة.');
    if (manual.title.trim().length < 3) throw new Error('عنوان المذكرة مطلوب (3 أحرف على الأقل).');
    if (!phases.length) throw new Error('أضف مرحلة واحدة على الأقل.');
    if (phases.some((phase) => !phase.titleAr.trim())) throw new Error('كل مرحلة تحتاج عنواناً.');
    if (mode === 'lesson' && !selectedLessonId) throw new Error('اختر درساً من المقرر أو انتقل إلى المذكرة اليدوية.');

    return {
      mode,
      lessonId: mode === 'lesson' ? selectedLessonId : null,
      manual:
        mode === 'manual'
          ? {
              ...manual,
              lessonNumber: manual.lessonNumber === '' ? null : Number(manual.lessonNumber),
            }
          : null,
      context: {
        ...context,
        levelId: numericLevel,
        subjectId: numericSubject,
        weekNumber: context.weekNumber === '' ? null : Number(context.weekNumber),
        sessionNumber: context.sessionNumber === '' ? null : Number(context.sessionNumber),
      },
      phases: phases.map((phase, index) => ({
        phase: phase.phase,
        titleAr: phase.titleAr,
        teacherActivity: phase.teacherActivity,
        learnerActivity: phase.learnerActivity,
        durationMinutes: Number(phase.durationMinutes) || 0,
        order: index + 1,
        notes: phase.notes ?? null,
      })),
    };
  };

  const savePlan = async (status: 'DRAFT' | 'VALIDATED') => {
    setBusy(true);
    setMessage(null);
    try {
      const payload = buildPayload();
      const data = currentPlan
        ? await api<{ plan: Plan }>(`/api/plans/${currentPlan.id}`, {
            method: 'PATCH',
            body: JSON.stringify({
              context: payload.context,
              title: manual.title,
              objective: manual.objective,
              competency: manual.competency,
              prerequisites: manual.prerequisites,
              materials: manual.materials,
              assessment: manual.assessment,
              remediation: manual.remediation,
              notes: context.notes,
              phases: payload.phases,
              status,
              changeNote: 'تحديث من محرر المذكرة',
            }),
          })
        : await api<{ plan: Plan }>('/api/plans', {
            method: 'POST',
            body: JSON.stringify({ ...payload, status }),
          });
      setPlan(data.plan);
      setMessage({
        tone: 'success',
        title: status === 'VALIDATED' ? 'تم حفظ المذكرة ومصادقتها' : 'تم حفظ المذكرة',
        text: `النسخة ${data.plan.version} — يمكنك الآن الطباعة أو تصدير PDF.`,
      });
      await loadPlans();
    } catch (error) {
      setMessage({ tone: 'danger', title: 'تعذر حفظ المذكرة', text: (error as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const savePreferences = async () => {
    setBusy(true);
    try {
      const data = await api<{ preferences: Catalog['preferences'] }>('/api/preferences', {
        method: 'PUT',
        body: JSON.stringify({
          fullName: context.teacherName,
          schoolName: context.schoolName,
          regionName: context.regionName,
          directorateName: context.directorateName,
          academicYear: context.academicYear,
          defaultTemplate: context.template,
          defaultDuration: context.durationMinutes,
        }),
      });
      setCatalog((previous) => (previous ? { ...previous, preferences: data.preferences } : previous));
      setMessage({ tone: 'success', title: 'تم حفظ التفضيلات', text: 'ستُستخدم هذه البيانات تلقائياً في المذكرات القادمة على هذا الجهاز.' });
    } catch (error) {
      setMessage({ tone: 'danger', title: 'تعذر حفظ التفضيلات', text: (error as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const duplicateCurrent = async (plan?: Plan) => {
    const target = plan || currentPlan;
    if (!target) {
      setMessage({ tone: 'warning', title: 'احفظ المذكرة أولاً', text: 'يمكن نسخ المذكرات المحفوظة فقط.' });
      return;
    }
    setBusy(true);
    try {
      const data = await api<{ plan: Plan }>(`/api/plans/${target.id}/duplicate`, { method: 'POST' });
      setPlan(data.plan);
      setContext(planToContext(data.plan));
      setManual(manualFromPlan(data.plan));
      setPhases(clonePhases(data.plan.phases));
      setSelected(data.plan.lessonId || '');
      setMode(data.plan.lessonId ? 'lesson' : 'manual');
      setTab('build');
      setMessage({ tone: 'success', title: 'تم إنشاء نسخة جديدة', text: 'النسخة الجديدة مسودة مستقلة عن الأصل.' });
      await loadPlans();
    } catch (error) {
      setMessage({ tone: 'danger', title: 'تعذر نسخ المذكرة', text: (error as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const deletePlan = async (plan: Plan) => {
    if (!window.confirm(`حذف المذكرة «${plan.title}» نهائياً؟`)) return;
    setBusy(true);
    try {
      await api(`/api/plans/${plan.id}`, { method: 'DELETE' });
      if (currentPlan?.id === plan.id) {
        setPlan(null);
        setMessage({ tone: 'info', title: 'تم حذف المذكرة المفتوحة', text: 'يمكنك إنشاء مذكرة جديدة أو فتح مذكرة أخرى.' });
      }
      await loadPlans();
    } catch (error) {
      setMessage({ tone: 'danger', title: 'تعذر حذف المذكرة', text: (error as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const printPlan = (plan?: Plan) => {
    const target = plan || currentPlan;
    if (!target) {
      setMessage({ tone: 'warning', title: 'احفظ المذكرة أولاً', text: 'الطباعة متاحة للمذكرات المحفوظة حتى تحصل على مرجع ثابت.' });
      return;
    }
    const template = target.template === 'compact' ? 'compact' : 'formal';
    window.open(`/tools/daily-lesson-plan/print/${target.id}?template=${template}`, '_blank', 'noopener');
  };

  const openPdf = (plan: Plan | undefined, template: 'formal' | 'compact') => {
    const target = plan || currentPlan;
    if (!target) {
      setMessage({ tone: 'warning', title: 'احفظ المذكرة أولاً', text: 'تصدير PDF متاح للمذكرات المحفوظة.' });
      return;
    }
    window.open(`/api/plans/${target.id}/pdf?template=${template}`, '_blank', 'noopener');
  };

  const createSequence = async () => {
    setBusy(true);
    setMessage(null);
    try {
      if (!context.levelId || !context.subjectId) throw new Error('اختر المستوى والمادة.');
      if (!selectedSequenceIds.length) throw new Error('اختر درساً واحداً على الأقل.');
      const data = await api<{ plans: Plan[]; count: number }>('/api/plans/sequence', {
        method: 'POST',
        body: JSON.stringify({
          context: {
            ...context,
            levelId: Number(context.levelId),
            subjectId: Number(context.subjectId),
            weekNumber: null,
            sessionNumber: null,
          },
          lessonIds: selectedSequenceIds,
          startDate: sequenceSettings.startDate,
          spacingDays: sequenceSettings.spacingDays,
          sameDay: sequenceSettings.sameDay,
          sessionStart: sequenceSettings.sessionStart,
          weekStart: sequenceSettings.weekStart,
          status: 'DRAFT',
        }),
      });
      setMessage({ tone: 'success', title: `تم توليد ${data.count} مذكرة`, text: 'تجدها في مكتبة المذكرات، ويمكنك فتح كل واحدة وتعديلها.' });
      setSelectedSequenceIds([]);
      await loadPlans();
      setTab('library');
    } catch (error) {
      setMessage({ tone: 'danger', title: 'تعذر توليد السلسلة', text: (error as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const levelName = catalog?.levels.find((level) => level.id === context.levelId)?.name || '—';
  const subjectName = catalog?.subjects.find((subject) => subject.id === context.subjectId)?.name || '—';
  const selectedLesson = lessons.find((lesson) => lesson.id === selectedLessonId) || null;
  const sourceTitle = selectedLesson?.source?.title || currentPlan?.lesson?.source?.title || null;
  const verificationStatus =
    selectedLesson?.verificationStatus || currentPlan?.lesson?.verificationStatus || null;

  const previewModel: PreviewModel = {
    title: manual.title,
    objective: manual.objective,
    competency: manual.competency,
    prerequisites: manual.prerequisites,
    materials: manual.materials,
    assessment: manual.assessment,
    remediation: manual.remediation,
    notes: context.notes,
    context,
    levelName,
    subjectName,
    lessonNumber: mode === 'lesson' ? selectedLesson?.lessonNumber ?? currentPlan?.lessonNumber ?? null : manual.lessonNumber || null,
    pageRef: selectedLesson?.pageRef || currentPlan?.lesson?.pageRef || null,
    sourceTitle,
    verificationStatus,
    contentOrigin: mode === 'manual' ? 'MANUAL' : 'SOURCE',
    status: currentPlan?.status || 'DRAFT',
    phases,
  };

  const phaseSum = phases.reduce((sum, phase) => sum + (Number(phase.durationMinutes) || 0), 0);
  const hasLessonData = lessons.length > 0;

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50">
      <section className="relative overflow-hidden bg-primary text-white">
        <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle at 20% 10%, #F59E0B 0, transparent 28%), radial-gradient(circle at 80% 0%, #0F766E 0, transparent 30%)' }} />
        <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="max-w-3xl">
              <div className="mb-3 flex flex-wrap gap-2">
                <Badge tone="gold"><Sparkles className="h-3 w-3" /> محرك حتمي من قاعدة البيانات</Badge>
                <Badge tone="gold"><ShieldCheck className="h-3 w-3" /> بدون ذكاء اصطناعي افتراضي</Badge>
                <Badge tone="gold"><FileText className="h-3 w-3" /> A4 عربي RTL</Badge>
              </div>
              <h1 className="text-2xl font-extrabold leading-tight sm:text-3xl">
                المذكرة اليومية وفق <span className="text-accent">التعليم الصريح</span>
              </h1>
              <p className="mt-2 max-w-2xl text-[13px] leading-6 text-white/75">
                اختر المستوى والمادة والدرس، راجع المراحل الخمس، عدّلها، ثم احفظ واطبع أو صدّر PDF. كل حقل فارغ يبقى فارغاً ومُعلَّماً، ولا يُختلق أي محتوى غير موجود في المصدر.
              </p>
            </div>
            <div className="grid w-full max-w-sm grid-cols-3 gap-2">
              <Stat value={catalog?.lessonCount ?? '—'} label="درساً محمّلاً" />
              <Stat value={plansTotal} label="مذكرة محفوظة" />
              <Stat value={catalog?.levels.length ?? '—'} label="مستويات" tone="gold" />
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-1.5 rounded-xl bg-white/10 p-1.5 backdrop-blur-sm">
            {[
              { key: 'build' as const, label: 'المخطط', icon: PenLine },
              { key: 'library' as const, label: 'مكتبة المذكرات', icon: Library },
              { key: 'sequence' as const, label: 'سلسلة الحصص', icon: CalendarDays },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-[12px] font-extrabold transition sm:flex-none ${
                  tab === item.key ? 'bg-white text-primary shadow-sm' : 'text-white/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
        {message ? (
          <div className="mb-4">
            <Notice
              tone={message.tone}
              title={message.title}
              action={
                <button type="button" onClick={() => setMessage(null)} className="inline-flex items-center gap-1 text-[11px] font-extrabold underline">
                  <X className="h-3.5 w-3.5" /> إغلاق
                </button>
              }
            >
              {message.text}
            </Notice>
          </div>
        ) : null}

        {tab === 'library' ? (
          <PlansLibrary
            plans={plans}
            total={plansTotal}
            loading={plansLoading}
            filters={filters}
            levels={catalog?.levels || []}
            subjects={catalog?.subjects || []}
            onFiltersChange={setFilters}
            onApply={() => void loadPlans(filters)}
            onOpen={openPlan}
            onDuplicate={(plan) => void duplicateCurrent(plan)}
            onDelete={(plan) => void deletePlan(plan)}
            onPrint={printPlan}
            onPdf={openPdf}
          />
        ) : tab === 'sequence' ? (
          <SequenceBuilder
            catalog={catalog}
            context={context}
            lessons={lessons}
            loading={lessonLoading}
            selectedIds={selectedSequenceIds}
            settings={sequenceSettings}
            busy={busy}
            onContextChange={patchContext}
            onSelectedChange={setSelectedSequenceIds}
            onSettingsChange={setSequenceSettings}
            onCreate={() => void createSequence()}
          />
        ) : (
          <div id="planner-builder" className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_430px]">
            <div className="space-y-4">
              <SectionCard
                step="1"
                title="سياق المذكرة"
                description="بيانات المؤسسة والأستاذ(ة) والزمن. تُحفظ كتفضيلات افتراضية عند الطلب."
                action={
                  <button
                    type="button"
                    onClick={() => void savePreferences()}
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-primary/20 bg-primary/5 px-2.5 py-1.5 text-[10.5px] font-extrabold text-primary hover:bg-primary/10 disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" /> حفظ التفضيلات
                  </button>
                }
              >
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <Field label="السنة الدراسية" required>
                    <input value={context.academicYear} onChange={(event) => patchContext({ academicYear: event.target.value })} className={inputClass} placeholder="2026/2027" />
                  </Field>
                  <Field label="الجهة">
                    <input value={context.regionName} onChange={(event) => patchContext({ regionName: event.target.value })} className={inputClass} placeholder="مثال: جهة فاس مكناس" />
                  </Field>
                  <Field label="المديرية">
                    <input value={context.directorateName} onChange={(event) => patchContext({ directorateName: event.target.value })} className={inputClass} placeholder="المديرية الإقليمية" />
                  </Field>
                  <Field label="المؤسسة">
                    <input value={context.schoolName} onChange={(event) => patchContext({ schoolName: event.target.value })} className={inputClass} placeholder="اسم المدرسة" />
                  </Field>
                  <Field label="الأستاذ(ة)">
                    <input value={context.teacherName} onChange={(event) => patchContext({ teacherName: event.target.value })} className={inputClass} placeholder="الاسم الكامل" />
                  </Field>
                  <Field label="تاريخ المذكرة" required>
                    <input type="date" value={context.planDate} onChange={(event) => patchContext({ planDate: event.target.value })} className={inputClass} />
                  </Field>
                  <Field label="المستوى" required>
                    <select value={context.levelId} onChange={(event) => patchContext({ levelId: Number(event.target.value) || '', pathway: '' })} className={selectClass}>
                      <option value="">اختر المستوى</option>
                      {catalog?.levels.map((level) => (
                        <option key={level.id} value={level.id}>{level.name}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="المادة" required>
                    <select value={context.subjectId} onChange={(event) => patchContext({ subjectId: Number(event.target.value) || '', pathway: '' })} className={selectClass}>
                      <option value="">اختر المادة</option>
                      {catalog?.subjects.map((subject) => (
                        <option key={subject.id} value={subject.id}>{subject.name}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="المسار">
                    <select value={context.pathway} onChange={(event) => patchContext({ pathway: event.target.value })} className={selectClass} disabled={pathways.length === 0}>
                      <option value="">كل المسارات</option>
                      {pathways.map((pathway) => (
                        <option key={pathway} value={pathway}>{pathway}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="الأسبوع">
                    <input type="number" min={1} max={40} value={context.weekNumber} onChange={(event) => patchContext({ weekNumber: event.target.value === '' ? '' : Number(event.target.value) })} className={inputClass} placeholder="1" />
                  </Field>
                  <Field label="رقم الحصة">
                    <input type="number" min={1} max={60} value={context.sessionNumber} onChange={(event) => patchContext({ sessionNumber: event.target.value === '' ? '' : Number(event.target.value) })} className={inputClass} placeholder="1" />
                  </Field>
                  <Field label="المدة الإجمالية (دقيقة)" required>
                    <input type="number" min={25} max={240} value={context.durationMinutes} onChange={(event) => patchContext({ durationMinutes: Number(event.target.value) || 60 })} className={inputClass} />
                  </Field>
                  <Field label="قالب العرض" hint="يمكن تغييره قبل الطباعة أو التصدير.">
                    <select value={context.template} onChange={(event) => patchContext({ template: event.target.value === 'compact' ? 'compact' : 'formal' })} className={selectClass}>
                      <option value="formal">رسمي — جدول المراحل</option>
                      <option value="compact">مكثّف — بطاقات</option>
                    </select>
                  </Field>
                  <Field label="ملاحظات عامة" className="sm:col-span-2 lg:col-span-3">
                    <textarea value={context.notes} onChange={(event) => patchContext({ notes: event.target.value })} rows={2} className={`${inputClass} resize-y`} placeholder="ملاحظات إدارية أو تربوية تظهر في نهاية المذكرة." />
                  </Field>
                </div>
                <div className="mt-3 flex items-start gap-2 rounded-xl border border-sky-100 bg-sky-50/60 px-3 py-2 text-[10.5px] font-bold leading-5 text-sky-800">
                  <Database className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                  الجهة والمديرية والمؤسسة حقول حرة لأن قاعدة البيانات المحلية لا تتضمن دليلاً رسمياً كاملاً بعد. لن تُستبدل بأي بيانات مُخمَّنة.
                </div>
              </SectionCard>

              <SectionCard
                step="2"
                title="اختيار الدرس من المقرر"
                description="ابحث في الدروس المحمّلة لهذه التركيبة. عند غياب التركيبة تظهر رسالة صريحة مع خيار المذكرة اليدوية."
                action={
                  <Badge tone={hasLessonData ? 'green' : 'amber'}>
                    {lessonLoading ? 'جارٍ التحميل' : hasLessonData ? `${lessons.length} درساً` : 'لا توجد دروس'}
                  </Badge>
                }
              >
                <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                  <div className="relative">
                    <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      value={lessonSearch}
                      onChange={(event) => setLessonSearch(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') setAppliedSearch(lessonSearch);
                      }}
                      className={`${inputClass} pr-9`}
                      placeholder="ابحث بعنوان الدرس أو الهدف أو الوسائل…"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setAppliedSearch(lessonSearch)} className="rounded-xl bg-primary px-4 py-2.5 text-xs font-extrabold text-white hover:bg-primary/90">بحث</button>
                    <button type="button" onClick={() => { setLessonSearch(''); setAppliedSearch(''); }} className="rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-extrabold text-slate-600 hover:bg-slate-50">مسح</button>
                  </div>
                </div>

                {lessonMessage ? (
                  <div className="mt-3">
                    <Notice
                      tone="warning"
                      title="لا توجد دروس لهذه التركيبة"
                      action={
                        <button type="button" onClick={startManual} className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-amber-600">
                          <PenLine className="h-3.5 w-3.5" /> إنشاء مذكرة يدوية
                        </button>
                      }
                    >
                      {lessonMessage}
                    </Notice>
                  </div>
                ) : null}

                {lessonLoading ? (
                  <div className="py-6 text-center"><Spinner label="جارٍ تحميل الدروس…" /></div>
                ) : lessons.length > 0 ? (
                  <div className="mt-3 max-h-[330px] space-y-2 overflow-y-auto pl-1">
                    {lessons.map((lesson) => {
                      const active = mode === 'lesson' && lesson.id === selectedLessonId;
                      return (
                        <button
                          key={lesson.id}
                          type="button"
                          onClick={() => applyLesson(lesson)}
                          className={`flex w-full items-start gap-3 rounded-xl border p-3 text-right transition ${
                            active ? 'border-primary bg-primary/5 shadow-sm' : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${active ? 'border-primary bg-primary text-[10px] text-white' : 'border-slate-300'}`}>
                            {active ? '✓' : ''}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-1.5">
                              <Badge tone="slate">الدرس {lesson.lessonNumber}</Badge>
                              {lesson.unit ? <Badge tone="blue">{lesson.unit.title}</Badge> : null}
                              <span className={`rounded-full border px-1.5 py-0.5 text-[9.5px] font-extrabold ${verificationClass(lesson.verificationStatus)}`}>
                                {VERIFICATION_LABELS[lesson.verificationStatus] || lesson.verificationStatus}
                              </span>
                            </span>
                            <span className="mt-1 block text-[12.5px] font-extrabold leading-5 text-slate-800">{lesson.title}</span>
                            <span className="mt-0.5 block text-[10.5px] font-bold text-slate-400">
                              {lesson.pathway} • {lesson.phases.length} مراحل • {lesson.durationMinutes} د
                              {lesson.pageRef ? ` • ص ${lesson.pageRef}` : ''}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : !lessonMessage ? (
                  <div className="mt-3">
                    <EmptyState
                      icon={<BookOpenCheck className="h-5 w-5" />}
                      title="اختر المستوى والمادة"
                      description="ستظهر الدروس المتاحة بعد اختيار التركيبة. لا يوجد توليد آلي لأي درس غير موجود."
                    />
                  </div>
                ) : null}

                {mode === 'manual' ? (
                  <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11px] font-bold leading-5 text-amber-800">
                    أنت الآن في وضع المذكرة اليدوية. الحقول أدناه فارغة عمداً ولم تُملأ من أي مصدر. يمكنك اختيار درس من القائمة أعلاه للعودة إلى وضع المقرر.
                  </div>
                ) : null}

                {mode === 'lesson' && selectedLesson ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[10.5px] font-bold text-slate-600">
                    <ShieldCheck className="h-4 w-4 text-primary" />
                    المصدر: {selectedLesson.source?.title || 'غير محدد'}
                    <span className={`rounded-full border px-2 py-0.5 text-[9.5px] font-extrabold ${verificationClass(selectedLesson.verificationStatus)}`}>
                      {VERIFICATION_LABELS[selectedLesson.verificationStatus] || selectedLesson.verificationStatus}
                    </span>
                    {selectedLesson.source?.url ? (
                      <a href={selectedLesson.source.url} target="_blank" rel="noreferrer noopener" className="mr-auto text-primary underline">عرض المصدر</a>
                    ) : null}
                  </div>
                ) : null}
              </SectionCard>

              <SectionCard
                step="3"
                title="بطاقة الدرس"
                description="حقول قابلة للتحرير. ما لا يرد في المصدر يظهر كفراغ صريح ولا يُستنتج آلياً."
                action={
                  <div className="flex gap-1.5">
                    <button type="button" onClick={startManual} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10.5px] font-extrabold text-slate-600 hover:bg-slate-50">
                      <PenLine className="h-3.5 w-3.5" /> مذكرة يدوية
                    </button>
                    <button type="button" onClick={resetForm} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10.5px] font-extrabold text-slate-600 hover:bg-slate-50">
                      <RefreshCw className="h-3.5 w-3.5" /> إعادة تعيين
                    </button>
                  </div>
                }
              >
                <div className="space-y-3">
                  <Field label="عنوان الدرس / المذكرة" required>
                    <input value={manual.title} onChange={(event) => setManual({ ...manual, title: event.target.value })} className={`${inputClass} text-base font-extrabold`} placeholder="عنوان واضح للدرس" />
                  </Field>
                  <div className="grid gap-3 md:grid-cols-2">
                    <Field label="الهدف التعلمي">
                      <textarea value={manual.objective} onChange={(event) => setManual({ ...manual, objective: event.target.value })} rows={3} className={`${inputClass} resize-y text-[12px] leading-6`} placeholder="يُترك فارغاً إن لم يرد في المصدر." />
                    </Field>
                    <Field label="الكفاية المستهدفة">
                      <textarea value={manual.competency} onChange={(event) => setManual({ ...manual, competency: event.target.value })} rows={3} className={`${inputClass} resize-y text-[12px] leading-6`} placeholder="الكفاية المرتبطة بالدرس." />
                    </Field>
                    <Field label="المكتسبات السابقة">
                      <textarea value={manual.prerequisites} onChange={(event) => setManual({ ...manual, prerequisites: event.target.value })} rows={2} className={`${inputClass} resize-y text-[12px] leading-6`} placeholder="ما يحتاجه المتعلم(ة) قبل الدرس." />
                    </Field>
                    <Field label="الوسائل والمواد">
                      <textarea value={manual.materials} onChange={(event) => setManual({ ...manual, materials: event.target.value })} rows={2} className={`${inputClass} resize-y text-[12px] leading-6`} placeholder="الوسائل Didactiques المذكورة في المصدر." />
                    </Field>
                    <Field label="التقويم">
                      <textarea value={manual.assessment} onChange={(event) => setManual({ ...manual, assessment: event.target.value })} rows={2} className={`${inputClass} resize-y text-[12px] leading-6`} placeholder="كيف تتحقق من بلوغ الهدف؟" />
                    </Field>
                    <Field label="المعالجة والدعم">
                      <textarea value={manual.remediation} onChange={(event) => setManual({ ...manual, remediation: event.target.value })} rows={2} className={`${inputClass} resize-y text-[12px] leading-6`} placeholder="أنشطة المعالجة والتتبع." />
                    </Field>
                  </div>
                  <Field label="رقم الدرس في المقرر (اختياري)">
                    <input type="number" min={1} max={999} value={manual.lessonNumber} onChange={(event) => setManual({ ...manual, lessonNumber: event.target.value === '' ? '' : Number(event.target.value) })} className={inputClass} placeholder="مثال: 12" />
                  </Field>
                </div>
              </SectionCard>

              <SectionCard
                step="4"
                title="مراحل التعليم الصريح"
                description="خمس مراحل قابلة للتعديل والترتيب والمواءمة. يمكن إضافة مرحلة أو حذفها."
                action={<Badge tone={phaseSum === context.durationMinutes ? 'green' : 'amber'}>{phaseSum} دقيقة</Badge>}
              >
                <PhaseEditor phases={phases} onChange={setPhases} duration={context.durationMinutes} />
                {phases.length === 0 ? (
                  <div className="mt-3">
                    <Notice tone="warning" title="لا توجد مراحل بعد">
                      اختر درساً من المقرر أو ابدأ مذكرة يدوية لتظهر المراحل الخمس.
                    </Notice>
                  </div>
                ) : null}
              </SectionCard>
            </div>

            <aside className="space-y-4 xl:sticky xl:top-4 xl:self-start">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="flex items-center gap-2 text-sm font-extrabold text-primary">
                      <ClipboardCheck className="h-4 w-4" /> معاينة المذكرة
                    </h2>
                    <p className="mt-0.5 text-[10.5px] font-bold text-slate-400">
                      {currentPlan ? `محفوظة — النسخة ${currentPlan.version}` : 'مسودة غير محفوظة'}
                    </p>
                  </div>
                  <Badge tone={currentPlan ? 'green' : 'amber'}>{currentPlan ? 'محفوظة' : 'مسودة'}</Badge>
                </div>

                <div className="mt-3">
                  <PlanPreview model={previewModel} />
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => void savePlan('DRAFT')} disabled={busy} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2.5 text-[11.5px] font-extrabold text-white hover:bg-primary/90 disabled:opacity-50">
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} حفظ مسودة
                  </button>
                  <button type="button" onClick={() => void savePlan('VALIDATED')} disabled={busy} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-secondary px-3 py-2.5 text-[11.5px] font-extrabold text-white hover:bg-secondary/90 disabled:opacity-50">
                    <CheckCircle2 className="h-4 w-4" /> حفظ ومصادقة
                  </button>
                </div>

                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => printPlan()} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2.5 text-[11px] font-extrabold text-slate-600 hover:bg-slate-50">
                    <Printer className="h-4 w-4" /> طباعة
                  </button>
                  <button type="button" onClick={() => openPdf(undefined, context.template)} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2.5 text-[11px] font-extrabold text-slate-600 hover:bg-slate-50">
                    <FileDown className="h-4 w-4" /> PDF
                  </button>
                  <button type="button" onClick={() => openPdf(undefined, 'formal')} className="rounded-xl border border-slate-200 px-2 py-2 text-[10px] font-extrabold text-slate-500 hover:bg-slate-50">PDF رسمي</button>
                  <button type="button" onClick={() => openPdf(undefined, 'compact')} className="rounded-xl border border-slate-200 px-2 py-2 text-[10px] font-extrabold text-slate-500 hover:bg-slate-50">PDF مكثّف</button>
                </div>

                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={() => void duplicateCurrent()} disabled={busy} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-2 py-2 text-[10.5px] font-extrabold text-slate-600 hover:bg-slate-50 disabled:opacity-50">
                    <Copy className="h-3.5 w-3.5" /> نسخ
                  </button>
                  {currentPlan ? (
                    <button type="button" onClick={() => void deletePlan(currentPlan)} disabled={busy} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 px-2 py-2 text-[10.5px] font-extrabold text-rose-600 hover:bg-rose-50 disabled:opacity-50">
                      <Trash2 className="h-3.5 w-3.5" /> حذف
                    </button>
                  ) : null}
                </div>

                {phaseSum !== context.durationMinutes ? (
                  <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[10.5px] font-bold leading-5 text-amber-800">
                    مجموع المراحل {phaseSum} دقيقة بينما المدة المعلنة {context.durationMinutes} دقيقة.
                    <button type="button" onClick={() => setPhases(redistribute(phases, context.durationMinutes))} className="mr-1 underline">مواءمة تلقائية</button>
                  </div>
                ) : null}

                <p className="mt-3 flex items-start gap-1.5 text-[9.5px] font-bold leading-4 text-slate-400">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  المذكرات مرتبطة بهذا الجهاز فقط. لا حساب أستاذ ولا بريد إلكتروني.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <h3 className="flex items-center gap-2 text-[12px] font-extrabold text-primary">
                  <Layers3 className="h-4 w-4" /> حالة المصدر
                </h3>
                {sourceTitle ? (
                  <div className="mt-2 space-y-2">
                    <p className="text-[11px] font-bold leading-5 text-slate-600">{sourceTitle}</p>
                    <span className={`inline-flex rounded-full border px-2 py-0.5 text-[9.5px] font-extrabold ${verificationClass(verificationStatus)}`}>
                      {VERIFICATION_LABELS[verificationStatus || 'UNVERIFIED'] || 'غير مُتحقَّق منها'}
                    </span>
                    <p className="text-[10px] leading-5 text-slate-400">
                      المصادر التراثية والملفات المرفوعة من الأساتذة ليست وثائق رسمية. راجعها قبل أي اعتماد إداري.
                    </p>
                  </div>
                ) : (
                  <p className="mt-2 text-[10.5px] leading-5 text-slate-400">
                    لا يوجد مصدر مرتبط بهذه المذكرة اليدوية. الحقول الفارغة تبقى مسؤولية الأستاذ(ة).
                  </p>
                )}
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
