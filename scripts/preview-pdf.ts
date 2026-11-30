/**
 * Renders the latest plan (or a plan id passed as the first argument) to both
 * PDF templates for visual QA.
 *
 * Usage:
 *   npm run pdf:preview
 *   npm run pdf:preview -- <planId>
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { prisma } from '../src/lib/prisma';
import { getPlanById } from '../src/lib/plans';
import { renderPlanPdf } from '../src/lib/pdf/planPdf';

async function main() {
  const id = process.argv[2];
  const plan = id
    ? await getPlanById(id)
    : await prisma.dailyPlan
        .findFirst({ orderBy: { createdAt: 'desc' } })
        .then((row) => (row ? getPlanById(row.id) : null));

  if (!plan) {
    throw new Error('لا توجد مذكرة لتصديرها. أنشئ مذكرة أولاً أو مرّر معرّفها.');
  }

  const outDir = path.join(process.cwd(), 'docs', 'reports');
  await fs.mkdir(outDir, { recursive: true });
  for (const template of ['formal', 'compact'] as const) {
    const buffer = await renderPlanPdf(plan, template);
    const file = path.join(outDir, `sample-${template}.pdf`);
    await fs.writeFile(file, buffer);
    console.log(`${file} (${(buffer.length / 1024).toFixed(1)} KiB)`);
  }
  console.log(`plan: ${plan.id} — ${plan.title}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
