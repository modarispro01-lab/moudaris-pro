/**
 * Moudaris Pro seed — local development and controlled production imports.
 *
 * What this seed does:
 *   1. Upserts the academic year, levels and subjects (preserving existing rows).
 *   2. Registers the educational sources that were actually inspected.
 *   3. Imports the legacy curriculum matrix as LEGACY_UNVERIFIED content.
 *   4. Creates a derived five-phase Explicit Instruction sequence for each
 *      legacy lesson. Missing source fields are marked as missing, never invented.
 *
 * It is idempotent and does not delete teacher plans or custom content.
 *
 * Local:  npm run db:seed:local
 * Production: only after explicit approval and with a verified backup.
 */
import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { buildPhasesFromLesson } from '../src/lib/pedagogy/explicitInstruction';

const prisma = new PrismaClient();
const root = path.resolve(import.meta.dirname, '..');

type LegacyLesson = {
  lesson: number;
  page?: string;
  routine?: string;
  numbers?: string;
  ops?: string;
  game?: string;
  objectives?: string;
  independent?: string;
  materials?: string;
};

type LegacyData = Record<string, Record<string, Record<string, LegacyLesson[]>>>;

type ManifestSource = {
  key: string;
  title: string;
  url?: string;
  fileId?: string;
  localFile?: string;
  fileType?: string;
  publisher?: string;
  provenance?: string;
  verificationStatus?: string;
  checksum?: string;
  pageCount?: number;
  levels?: number[];
  periods?: Array<{ page: number; level: number | null; period: number; title: string }>;
  retrievedAt?: string;
  notes?: string;
};

type Manifest = { generatedAt: string; folderUrl?: string; sources: ManifestSource[] };

const legacyPayload = JSON.parse(
  fs.readFileSync(path.join(root, 'data', 'curriculum', 'legacy-curriculum.json'), 'utf8'),
) as { data: LegacyData; stats: Record<string, unknown>; note: string };

const manifest = JSON.parse(
  fs.readFileSync(path.join(root, 'data', 'sources', 'manifest.json'), 'utf8'),
) as Manifest;

const LEVEL_ORDER = [
  'المستوى الأول',
  'المستوى الثاني',
  'المستوى الثالث',
  'المستوى الرابع',
  'المستوى الخامس',
  'المستوى السادس',
];

const LEVEL_ALIASES: Record<string, string[]> = {
  'المستوى الأول': ['المستوى الأول', 'الأول ابتدائي', 'الأول'],
  'المستوى الثاني': ['المستوى الثاني', 'الثاني ابتدائي', 'الثاني'],
  'المستوى الثالث': ['المستوى الثالث', 'الثالث ابتدائي', 'الثالث'],
  'المستوى الرابع': ['المستوى الرابع', 'الرابع ابتدائي', 'الرابع'],
  'المستوى الخامس': ['المستوى الخامس', 'الخامس ابتدائي', 'الخامس'],
  'المستوى السادس': ['المستوى السادس', 'السادس ابتدائي', 'السادس'],
};

function sourceId(key: string) {
  return `src_${key.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
}

function asDate(value?: string) {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function defaultDuration(levelIndex: number, subject: string) {
  if (subject.includes('فرنسية')) return levelIndex === 1 ? 65 : 135;
  if (subject.includes('عربية')) return levelIndex === 1 ? 135 : 65;
  return 65;
}

async function main() {
  console.log('Seeding Moudaris Pro local database…');

  await prisma.academicYear.upsert({
    where: { label: '2026/2027' },
    update: { isActive: true },
    create: {
      label: '2026/2027',
      startsOn: new Date('2026-09-01T00:00:00.000Z'),
      endsOn: new Date('2027-07-31T00:00:00.000Z'),
      isActive: true,
    },
  });

  const levels = new Map<string, { id: number; name: string }>();
  for (const canonical of LEVEL_ORDER) {
    const aliases = LEVEL_ALIASES[canonical];
    let level = await prisma.level.findFirst({ where: { name: { in: aliases } } });
    if (!level) {
      level = await prisma.level.create({ data: { name: canonical } });
    }
    levels.set(canonical, { id: level.id, name: level.name });
  }

  const subjectNames = ['الرياضيات', 'اللغة العربية', 'اللغة الفرنسية', 'النشاط العلمي'];
  const subjects = new Map<string, { id: number; name: string }>();
  for (const name of subjectNames) {
    let subject = await prisma.subject.findUnique({ where: { name } });
    if (!subject) subject = await prisma.subject.create({ data: { name } });
    subjects.set(name, { id: subject.id, name: subject.name });
  }

  const sourceIds = new Map<string, string>();
  for (const source of manifest.sources) {
    const id = sourceId(source.key);
    sourceIds.set(source.key, id);
    const details = [
      source.fileType ? `النوع: ${source.fileType}` : null,
      source.pageCount ? `عدد الصفحات: ${source.pageCount}` : null,
      source.levels?.length ? `المستويات: ${source.levels.join('، ')}` : null,
      source.notes,
    ]
      .filter(Boolean)
      .join('\n');
    await prisma.lessonSource.upsert({
      where: { id },
      update: {
        title: source.title,
        url: source.url ?? null,
        fileId: source.fileId ?? null,
        publisher: source.publisher,
        provenance: source.provenance || 'UNKNOWN',
        verificationStatus: source.verificationStatus || 'UNVERIFIED',
        checksum: source.checksum,
        notes: details,
        retrievedAt: asDate(source.retrievedAt),
        verifiedAt: source.verificationStatus === 'PARTIALLY_VERIFIED' ? asDate(source.retrievedAt) : undefined,
      },
      create: {
        id,
        title: source.title,
        url: source.url,
        fileId: source.fileId,
        publisher: source.publisher,
        provenance: source.provenance || 'UNKNOWN',
        verificationStatus: source.verificationStatus || 'UNVERIFIED',
        checksum: source.checksum,
        notes: details,
        retrievedAt: asDate(source.retrievedAt),
        verifiedAt: source.verificationStatus === 'PARTIALLY_VERIFIED' ? asDate(source.retrievedAt) : undefined,
      },
    });
  }

  // ---------------------------------------------------------------------
  // Curriculum units from the inspected period distributions.
  // Only metadata is imported: period titles/numbers, source and page.
  // ---------------------------------------------------------------------
  let unitsCreated = 0;
  const frenchSource = manifest.sources.find((s) => s.key === 'drive-fr-distribution');
  if (frenchSource?.periods?.length) {
    const subject = subjects.get('اللغة الفرنسية');
    for (const period of frenchSource.periods) {
      if (!period.level || !period.title) continue;
      const level = levels.get(LEVEL_ORDER[period.level - 1]);
      if (!level || !subject) continue;
      await prisma.curriculumUnit.upsert({
        where: {
          levelId_subjectId_periodNumber_title_pathway: {
            levelId: level.id,
            subjectId: subject.id,
            periodNumber: period.period,
            title: period.title,
            pathway: '',
          },
        },
        update: {
          sourceId: sourceIds.get('drive-fr-distribution'),
          verificationStatus: 'SOURCE_METADATA_ONLY',
          order: period.period,
        },
        create: {
          levelId: level.id,
          subjectId: subject.id,
          title: period.title,
          periodNumber: period.period,
          order: period.period,
          sourceId: sourceIds.get('drive-fr-distribution'),
          verificationStatus: 'SOURCE_METADATA_ONLY',
        },
      });
      unitsCreated++;
    }
  }

  for (const [key, source] of Object.entries(sourceIds)) {
    const match = key.match(/^src_drive_math_l(\d)$/);
    if (!match) continue;
    const levelIndex = Number(match[1]);
    const level = levels.get(LEVEL_ORDER[levelIndex - 1]);
    if (!level) continue;
    for (const subjectName of ['الرياضيات', 'النشاط العلمي']) {
      const subject = subjects.get(subjectName);
      if (!subject) continue;
      for (let period = 1; period <= 5; period++) {
        const title = `الفترة ${period}`;
        await prisma.curriculumUnit.upsert({
          where: {
            levelId_subjectId_periodNumber_title_pathway: {
              levelId: level.id,
              subjectId: subject.id,
              periodNumber: period,
              title,
              pathway: '',
            },
          },
          update: { sourceId: source, verificationStatus: 'SOURCE_METADATA_ONLY', order: period },
          create: {
            levelId: level.id,
            subjectId: subject.id,
            title,
            periodNumber: period,
            order: period,
            sourceId: source,
            verificationStatus: 'SOURCE_METADATA_ONLY',
          },
        });
        unitsCreated++;
      }
    }
  }

  const arabicSource = sourceIds.get('drive-ar-distribution');
  const arabicLevel1 = levels.get('المستوى الأول');
  const arabicSubject = subjects.get('اللغة العربية');
  if (arabicSource && arabicLevel1 && arabicSubject) {
    await prisma.curriculumUnit.upsert({
      where: {
        levelId_subjectId_periodNumber_title_pathway: {
          levelId: arabicLevel1.id,
          subjectId: arabicSubject.id,
          periodNumber: 1,
          title: 'من نحن',
          pathway: '',
        },
      },
      update: { sourceId: arabicSource, verificationStatus: 'SOURCE_METADATA_ONLY', order: 1 },
      create: {
        levelId: arabicLevel1.id,
        subjectId: arabicSubject.id,
        title: 'من نحن',
        periodNumber: 1,
        order: 1,
        sourceId: arabicSource,
        verificationStatus: 'SOURCE_METADATA_ONLY',
      },
    });
    unitsCreated++;
  }

  // ---------------------------------------------------------------------
  // Legacy lessons
  // ---------------------------------------------------------------------
  let lessonsUpserted = 0;
  let phasesUpserted = 0;
  const legacySourceId = sourceIds.get('legacy-moudhira');

  for (let levelIndex = 1; levelIndex <= LEVEL_ORDER.length; levelIndex++) {
    const levelKey = LEVEL_ORDER[levelIndex - 1];
    const level = levels.get(levelKey);
    const levelData = legacyPayload.data[levelKey];
    if (!level || !levelData) continue;

    for (const [subjectName, pathways] of Object.entries(levelData)) {
      const subject = subjects.get(subjectName);
      if (!subject) continue;
      for (const [pathway, lessons] of Object.entries(pathways)) {
        for (const lesson of lessons) {
          const lessonNumber = Number(lesson.lesson);
          if (!Number.isFinite(lessonNumber) || lessonNumber < 1) continue;

          const isMath = subjectName.includes('رياضيات');
          const title = isMath
            ? lesson.numbers || lesson.objectives || `الحصة ${lessonNumber}`
            : lesson.routine || lesson.numbers || `الحصة ${lessonNumber}`;
          const objective = lesson.objectives || null;
          const durationMinutes = defaultDuration(levelIndex, subjectName);

          const record = await prisma.lesson.upsert({
            where: {
              levelId_subjectId_pathway_lessonNumber: {
                levelId: level.id,
                subjectId: subject.id,
                pathway,
                lessonNumber,
              },
            },
            update: {
              title,
              objective,
              materials: lesson.materials || null,
              pageRef: lesson.page || null,
              durationMinutes,
              sourceId: legacySourceId,
              verificationStatus: 'LEGACY_UNVERIFIED',
              origin: 'LEGACY_IMPORT',
              isActive: true,
            },
            create: {
              levelId: level.id,
              subjectId: subject.id,
              pathway,
              lessonNumber,
              title,
              objective,
              materials: lesson.materials || null,
              pageRef: lesson.page || null,
              durationMinutes,
              sourceId: legacySourceId,
              verificationStatus: 'LEGACY_UNVERIFIED',
              origin: 'LEGACY_IMPORT',
            },
          });
          lessonsUpserted++;

          const phases = buildPhasesFromLesson({
            title,
            objective,
            materials: lesson.materials,
            routine: lesson.routine,
            numbers: lesson.numbers,
            ops: lesson.ops,
            game: lesson.game,
            independent: lesson.independent,
            subjectName,
            levelName: level.name,
            lessonNumber,
            durationMinutes,
          });

          for (const phase of phases) {
            await prisma.lessonPhase.upsert({
              where: { lessonId_order: { lessonId: record.id, order: phase.order } },
              update: {
                phase: phase.phase,
                titleAr: phase.titleAr,
                teacherActivity: phase.teacherActivity,
                learnerActivity: phase.learnerActivity,
                durationMinutes: phase.durationMinutes,
                origin: phase.origin,
                notes: phase.notes,
              },
              create: {
                lessonId: record.id,
                phase: phase.phase,
                titleAr: phase.titleAr,
                teacherActivity: phase.teacherActivity,
                learnerActivity: phase.learnerActivity,
                durationMinutes: phase.durationMinutes,
                order: phase.order,
                origin: phase.origin,
                notes: phase.notes,
              },
            });
            phasesUpserted++;
          }
        }
      }
    }
  }

  // Record the import batch without deleting previous history.
  await prisma.importBatch.create({
    data: {
      sourceId: legacySourceId,
      status: 'COMPLETED',
      total: lessonsUpserted,
      imported: lessonsUpserted,
      skipped: 0,
      completedAt: new Date(),
      errors: null,
    },
  });

  const counts = {
    levels: await prisma.level.count(),
    subjects: await prisma.subject.count(),
    sources: await prisma.lessonSource.count(),
    units: await prisma.curriculumUnit.count(),
    lessons: await prisma.lesson.count(),
    phases: await prisma.lessonPhase.count(),
    plans: await prisma.dailyPlan.count(),
  };

  console.log(
    JSON.stringify(
      {
        ok: true,
        academicYear: '2026/2027',
        unitsCreated,
        lessonsUpserted,
        phasesUpserted,
        counts,
        legacyStats: legacyPayload.stats,
      },
      null,
      2,
    ),
  );
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
