/**
 * Generates the data-quality report used by the admin dashboard, the test
 * report and the deployment review.
 *
 * Usage:
 *   npm run qa:data
 *
 * The script is read-only. It never modifies lessons, sources or plans.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { buildDataQualityReport, type DataQualityReport } from '../src/lib/dataQuality';
import { prisma } from '../src/lib/prisma';

const REPORTS_DIR = path.join(process.cwd(), 'docs', 'reports');

const SEVERITY_LABELS: Record<string, string> = {
  critical: 'حرج',
  warning: 'تحذير',
  info: 'معلومة',
};

const STATUS_LABELS: Record<string, string> = {
  VERIFIED: 'مُتحقَّق منها',
  PARTIALLY_VERIFIED: 'مُتحقَّق منها جزئياً',
  SOURCE_METADATA_ONLY: 'بيانات مصدر فقط',
  LEGACY_UNVERIFIED: 'بيانات تراثية غير رسمية',
  UNVERIFIED: 'غير مُتحقَّق منها',
  DRAFT: 'مسودة',
  VALIDATED: 'مصادق عليها',
  ARCHIVED: 'مؤرشفة',
};

function escapeCell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function toMarkdown(report: DataQualityReport): string {
  const lines: string[] = [];
  lines.push('# تقرير جودة البيانات — Moudaris Pro');
  lines.push('');
  lines.push(`- تاريخ التوليد: ${report.generatedAt}`);
  lines.push('- النطاق: قاعدة البيانات المحلية (بيانات تجريبية/تراثية، وليست وثائق رسمية).');
  lines.push('- الأداة: `npm run qa:data` — للقراءة فقط.');
  lines.push('');

  lines.push('## 1. الإجماليات');
  lines.push('');
  lines.push('| العنصر | العدد |');
  lines.push('| --- | ---: |');
  lines.push(`| المستويات | ${report.totals.levels} |`);
  lines.push(`| المواد | ${report.totals.subjects} |`);
  lines.push(`| المصادر | ${report.totals.sources} |`);
  lines.push(`| الوحدات | ${report.totals.units} |`);
  lines.push(`| الدروس | ${report.totals.lessons} |`);
  lines.push(`| الدروس المفعّلة | ${report.totals.activeLessons} |`);
  lines.push(`| مراحل الدروس | ${report.totals.phases} |`);
  lines.push(`| المذكرات | ${report.totals.plans} |`);
  lines.push(`| مراجعات المذكرات | ${report.totals.revisions} |`);
  lines.push(`| دفعات الاستيراد | ${report.totals.importBatches} |`);
  lines.push('');

  lines.push('## 2. حالة التحقق من الدروس');
  lines.push('');
  lines.push('| الحالة | العدد |');
  lines.push('| --- | ---: |');
  for (const row of report.lessonsByVerification) {
    lines.push(`| ${escapeCell(STATUS_LABELS[row.status] || row.status)} | ${row.count} |`);
  }
  lines.push('');

  lines.push('## 3. اكتمال بطاقات الدروس');
  lines.push('');
  lines.push('| المؤشر | العدد |');
  lines.push('| --- | ---: |');
  lines.push(`| درس بموضوع تعلمي | ${report.completeness.withObjective} |`);
  lines.push(`| درس بوسائل | ${report.completeness.withMaterials} |`);
  lines.push(`| درس بخمس مراحل أو أكثر | ${report.completeness.withFivePhases} |`);
  lines.push(`| درس بمصدر مرتبط | ${report.completeness.withSource} |`);
  lines.push('');
  lines.push(`**درجة الاكتمال (هدف + وسائل + خمس مراحل): ${report.completeness.score}%**`);
  lines.push('');

  lines.push('## 4. الملاحظات حسب الخطورة');
  lines.push('');
  if (report.issues.length === 0) {
    lines.push('لا توجد ملاحظات مسجلة.');
  } else {
    for (const severity of ['critical', 'warning', 'info'] as const) {
      const issues = report.issues.filter((issue) => issue.severity === severity);
      if (!issues.length) continue;
      lines.push(`### ${SEVERITY_LABELS[severity]}`);
      lines.push('');
      lines.push('| الرمز | الملاحظة | العدد | الوصف |');
      lines.push('| --- | --- | ---: | --- |');
      for (const issue of issues) {
        lines.push(
          `| \`${issue.code}\` | ${escapeCell(issue.title)} | ${issue.count} | ${escapeCell(issue.description)} |`,
        );
      }
      lines.push('');
    }
  }

  lines.push('## 5. فجوات التغطية');
  lines.push('');
  if (report.coverageGaps.length === 0) {
    lines.push('كل تركيبات المستوى/المادة لديها دروس.');
  } else {
    lines.push('| المستوى | المادة |');
    lines.push('| --- | --- |');
    for (const gap of report.coverageGaps) {
      lines.push(`| ${escapeCell(gap.level)} | ${escapeCell(gap.subject)} |`);
    }
    lines.push('');
    lines.push(
      '> هذه التركيبات لا تُولّد محتوى آلياً. يعرض المولّد رسالة صريحة ويقترح مذكرة يدوية.',
    );
  }
  lines.push('');

  lines.push('## 6. حدود التقرير');
  lines.push('');
  lines.push('- البيانات الحالية مشتقة من مصفوفة تعليمية تراثية وملفات أساتذة، وليست نسخة رسمية من وزارة التربية الوطنية.');
  lines.push('- «مُتحقَّق منها» تعني مطابقة داخلية للبنية والمرجع، لا اعتماداً رسمياً.');
  lines.push('- لا يفحص التقرير جودة المحتوى اللغوية أو التربوية؛ هذه مهمة مراجعة بشرية في لوحة الإدارة.');
  lines.push('');
  return lines.join('\n');
}

async function main() {
  const report = await buildDataQualityReport();
  await fs.mkdir(REPORTS_DIR, { recursive: true });
  await fs.writeFile(
    path.join(REPORTS_DIR, 'data-quality.json'),
    `${JSON.stringify(report, null, 2)}\n`,
    'utf8',
  );
  await fs.writeFile(path.join(REPORTS_DIR, 'DATA_QUALITY_REPORT.md'), toMarkdown(report), 'utf8');

  const critical = report.issues.filter((issue) => issue.severity === 'critical');
  console.log('تقرير جودة البيانات جاهز.');
  console.log(`  الدروس: ${report.totals.lessons} (مفعّلة: ${report.totals.activeLessons})`);
  console.log(`  المراحل: ${report.totals.phases}`);
  console.log(`  المذكرات: ${report.totals.plans}`);
  console.log(`  درجة الاكتمال: ${report.completeness.score}%`);
  console.log(`  ملاحظات حرجة: ${critical.length}`);
  console.log(`  الملفات: docs/reports/data-quality.json و docs/reports/DATA_QUALITY_REPORT.md`);
}

main()
  .catch((error) => {
    console.error('فشل توليد تقرير جودة البيانات:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
