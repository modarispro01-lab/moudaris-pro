/* ============================================================
   مساحة عمل الأستاذ — الأنواع الأساسية (النسخة ١)
   طبقة تخزين موحّدة جديدة: لا تعدّل أي مفتاح قديم في localStorage.
   ============================================================ */

import type { RoleGenders } from "@/lib/gender";
import type { TimetableState } from "@/components/timetable/types";
import { makeInitialState } from "@/components/timetable/defaults";

/** مفتاح الحفظ الوحيد لمساحة العمل في localStorage (النسخة ١) */
export const WORKSPACE_KEY = "modaris:workspace:v1";

/** الوثيقة الوحيدة للحفظ في النسخة ١ — كل شيء داخلها */
export interface Workspace {
  version: 1;
  updatedAt: string;
  profile: TeacherProfile;
  classes: ClassRef[];
  timetable: TimetableState;
  calendar: CalendarOverrides;
  /** بداية كل مرحلة: معرّف المرحلة ← تاريخ الاثنين ISO */
  stageStart?: Record<string, string>;
  weeks: WeekDoc[];
  mindMaps: Record<string, MindMapDoc>;
}

/** ملف الأستاذ الموحّد (يُملأ من الترحيل ويُحرَّر لاحقًا) */
export interface TeacherProfile {
  institution: string;
  teacher: string;
  director: string;
  inspector: string;
  academicYear: string;
  /** جنس صاحب كل توقيع — يُشتق من استعمال الزمن */
  genders?: RoleGenders;
}

/** مرجع صنف دراسي: مادة × مستوى × فوج */
export interface ClassRef {
  id: string;
  subjectId: string;
  levelId: string;
  group: string;
  weeklySessions: number;
}

/** وثيقة أسبوع كامل داخل مساحة العمل */
export interface WeekDoc {
  id: string;
  weekNumber: number;
  stageId: string;
  isoWeekStart: string;
  generatedFrom: "timetable" | "manual";
  generatedAt: string;
  days: DayDoc[];
}

/** يوم واحد داخل وثيقة الأسبوع */
export interface DayDoc {
  date: string;
  dayId: "mon" | "tue" | "wed" | "thu" | "fri" | "sat";
  skip?: SkipReason;
  /** رقم اليوم داخل الدورة التربوية (1..6) — يُحسب عند التوليد */
  cycleDay?: number;
  /** الأسبوع التربوي لهذا اليوم داخل المرحلة (1..6) */
  weekNumber?: number;
  lessons: LessonDoc[];
}

/** سبب تخطّي يوم (عطلة نهاية الأسبوع لا تحمل معرّفًا) */
export type SkipReason =
  | { kind: "weekend" }
  | { kind: "official-holiday"; id: string; label: string }
  | { kind: "religious-holiday"; id: string; label: string; confirmed: boolean }
  | { kind: "school-vacation"; id: string; label: string }
  | { kind: "teacher-absence"; label: string }
  | { kind: "manual-skip"; label: string };

/** حصة واحدة داخل يوم العمل */
export interface LessonDoc {
  id: string;
  periodId: string;
  block: "morning" | "afternoon";
  timeFrom: string;
  timeTo: string;
  breakMinutes: number;
  subjectId: string;
  subjectCode: string | null;
  levelNumber: number;
  levelLabel: string;
  groupLabel: string;
  sessionNumber: number;
  sessionOrdinal: number;
  /** موضع الأسبوع داخل المرحلة (1..6) الذي بُنيت منه الحصة — يطابق أسبوع الخطاطة */
  contentWeek?: number;
  component: string;
  /** محور المكوّن (مثل «الإنسان والصحة والتغذية») للمواد التي تُعرض باسمها ثم محورها */
  componentAxis?: string;
  topic: string;
  objectives: string;
  stages: string;
  materials?: string;
  note?: string;
  mindMapDocId?: string;
  edited: boolean;
  /** الحقول التي عدّلها الأستاذ(ة) يدوياً — تُحمى عند إعادة التوليد */
  editedFields?: LessonEditableField[];
}

/** الحقول القابلة للتحرير في بطاقة الحصة */
export type LessonEditableField =
  | "timeFrom"
  | "timeTo"
  | "groupLabel"
  | "component"
  | "topic"
  | "objectives"
  | "stages"
  | "materials"
  | "note";

/** فرع واحد في خريطة الحصة */
export interface MindMapBranch {
  id: string;
  label: string;
  text: string;
}

/** خريطة حصة محفوظة — المفتاح: التاريخ|الحصة|الفوج */
export interface MindMapDoc {
  key: string;
  branches: MindMapBranch[];
  updatedAt: string;
}

/** تعديلات الرزمة الدراسية: أيام مضافة أو مُزالة من جدول العمل */
export interface CalendarOverrides {
  schoolYear: string;
  added: CalendarDay[];
  removed: string[];
}

/** يوم مضاف يدويًا إلى الرزمة الدراسية */
export interface CalendarDay {
  date: string;
  label_ar: string;
  kind: "official-holiday" | "religious-holiday" | "school-vacation" | "exam";
  confirmed: boolean;
  source?: string;
}

/** ملف أستاذ فارغ (قبل الترحيل أو عند فشله) */
export function emptyProfile(): TeacherProfile {
  return {
    institution: "",
    teacher: "",
    director: "",
    inspector: "",
    academicYear: "",
  };
}

/**
 * مساحة عمل فارغة تمامًا — جدول الزمن يأتي من makeInitialState()
 * (نفس نقطة انطلاق مولّد استعمال الزمن) لضمان بنية صالحة دائمًا.
 */
export function emptyWorkspace(): Workspace {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    profile: emptyProfile(),
    classes: [],
    timetable: makeInitialState(),
    calendar: { schoolYear: "", added: [], removed: [] },
    weeks: [],
    mindMaps: {},
  };
}
