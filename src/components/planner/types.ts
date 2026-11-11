export type Catalog = {
  ok: boolean;
  levels: Array<{ id: number; name: string }>;
  subjects: Array<{ id: number; name: string }>;
  academicYears: Array<{ id: string; label: string; isActive: boolean }>;
  counts: Array<{ levelId: number; subjectId: number; count: number }>;
  pathways: Array<{ levelId: number; subjectId: number; pathway: string }>;
  sources: Array<{
    id: string;
    title: string;
    publisher: string | null;
    url: string | null;
    provenance: string;
    verificationStatus: string;
    checksum: string | null;
    retrievedAt: string | null;
    lessonCount: number;
  }>;
  preferences: Preferences | null;
  planCount: number;
  lessonCount: number;
};

export type Preferences = {
  fullName: string | null;
  schoolName: string | null;
  regionName: string | null;
  directorateName: string | null;
  academicYear: string | null;
  defaultTemplate: string;
  defaultDuration: number;
};

export type Source = {
  id: string;
  title: string;
  publisher: string | null;
  url: string | null;
  provenance: string;
  verificationStatus: string;
  checksum: string | null;
};

export type Phase = {
  id?: string;
  phase: string;
  titleAr: string;
  teacherActivity: string;
  learnerActivity: string;
  durationMinutes: number;
  order: number;
  origin?: string;
  notes?: string | null;
  isModified?: boolean;
};

export type Lesson = {
  id: string;
  levelId: number;
  subjectId: number;
  lessonNumber: number;
  title: string;
  objective: string | null;
  competency: string | null;
  prerequisites: string | null;
  materials: string | null;
  pageRef: string | null;
  pathway: string;
  durationMinutes: number;
  verificationStatus: string;
  origin: string;
  isActive: boolean;
  level: { id: number; name: string };
  subject: { id: number; name: string };
  unit: { id: string; title: string; periodNumber: number } | null;
  source: Source | null;
  phases: Phase[];
};

export type Plan = {
  id: string;
  academicYear: string;
  regionName: string | null;
  directorateName: string | null;
  schoolName: string | null;
  teacherName: string | null;
  levelId: number;
  subjectId: number;
  lessonId: string | null;
  pathway: string | null;
  weekNumber: number | null;
  sessionNumber: number | null;
  lessonNumber: number | null;
  planDate: string;
  durationMinutes: number;
  title: string;
  objective: string | null;
  competency: string | null;
  prerequisites: string | null;
  materials: string | null;
  assessment: string | null;
  remediation: string | null;
  notes: string | null;
  template: string;
  status: string;
  contentOrigin: string;
  sourceSnapshot: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  version: number;
  level: { id: number; name: string };
  subject: { id: number; name: string };
  lesson: {
    id: string;
    title: string;
    lessonNumber: number;
    pathway: string;
    pageRef: string | null;
    verificationStatus: string;
    origin: string;
    source: Source | null;
    unit: { id: string; title: string; periodNumber: number } | null;
  } | null;
  phases: Phase[];
};

export type PlannerContext = {
  academicYear: string;
  regionName: string;
  directorateName: string;
  schoolName: string;
  teacherName: string;
  levelId: number | '';
  subjectId: number | '';
  pathway: string;
  weekNumber: number | '';
  sessionNumber: number | '';
  planDate: string;
  durationMinutes: number;
  template: 'formal' | 'compact';
  notes: string;
};

export type ManualFields = {
  title: string;
  objective: string;
  competency: string;
  prerequisites: string;
  materials: string;
  assessment: string;
  remediation: string;
  lessonNumber: number | '';
};

export type LessonResponse = {
  ok: boolean;
  lessons: Lesson[];
  total: number;
  pathways: string[];
  available: boolean;
  level: { id: number; name: string } | null;
  subject: { id: number; name: string } | null;
  message: string | null;
  alternatives: {
    byLevel: Array<{ subjectId: number; count: number }>;
    bySubject: Array<{ levelId: number; count: number }>;
  };
};

export type PlansResponse = {
  ok: boolean;
  plans: Plan[];
  total: number;
};

export const PHASE_ORDER = [
  'PREPARATION',
  'MODELING',
  'GUIDED_PRACTICE',
  'INDEPENDENT_PRACTICE',
  'ASSESSMENT_REMEDIATION',
] as const;

export const PHASE_LABELS: Record<string, string> = {
  PREPARATION: 'التهيئة واستحضار المكتسبات',
  MODELING: 'النمذجة — أنا أفعل',
  GUIDED_PRACTICE: 'الممارسة الموجهة — نحن نفعل',
  INDEPENDENT_PRACTICE: 'الممارسة المستقلة — أنتم تفعلون',
  ASSESSMENT_REMEDIATION: 'التقويم والدعم والمعالجة',
};

export const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'مسودة',
  VALIDATED: 'مصادق عليها',
  ARCHIVED: 'مؤرشفة',
};

export const VERIFICATION_LABELS: Record<string, string> = {
  VERIFIED: 'مُتحقَّق منها',
  PARTIALLY_VERIFIED: 'مُتحقَّق منها جزئياً',
  SOURCE_METADATA_ONLY: 'بيانات مصدر فقط',
  LEGACY_UNVERIFIED: 'بيانات تراثية غير رسمية',
  UNVERIFIED: 'غير مُتحقَّق منها',
};

export function todayIso(): string {
  // Use the teacher's local calendar day, not the UTC day: a plan created at
  // 00:30 in Morocco must not be dated to the previous day.
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function formatDate(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(`${value}T00:00:00.000Z`);
  try {
    return new Intl.DateTimeFormat('ar-MA', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(date);
  } catch {
    return value instanceof Date ? value.toISOString().slice(0, 10) : value;
  }
}

export function phaseTotal(phases: Phase[]): number {
  return phases.reduce((sum, phase) => sum + (Number(phase.durationMinutes) || 0), 0);
}

export function verificationClass(status: string | null | undefined): string {
  if (status === 'VERIFIED') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (status === 'PARTIALLY_VERIFIED') return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-rose-50 text-rose-700 border-rose-200';
}

export function statusClass(status: string): string {
  if (status === 'VALIDATED') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (status === 'ARCHIVED') return 'bg-slate-100 text-slate-600 border-slate-200';
  return 'bg-amber-50 text-amber-700 border-amber-200';
}
