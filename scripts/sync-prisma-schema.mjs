#!/usr/bin/env node
/**
 * Generates the two Prisma schemas from prisma/schema.template.prisma.
 * The template is the single source of truth; generated files are committed
 * so that Vercel and other hosts can build without running custom scripts.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const templatePath = path.join(root, 'prisma', 'schema.template.prisma');
const template = fs.readFileSync(templatePath, 'utf8');

const targets = [
  { file: 'schema.prisma', provider: 'postgresql' },
  { file: 'schema.local.prisma', provider: 'sqlite' },
];

for (const target of targets) {
  if (!template.includes('__PROVIDER__')) {
    throw new Error('Template must contain the __PROVIDER__ placeholder');
  }
  const output = template.replace('__PROVIDER__', target.provider);
  fs.writeFileSync(path.join(root, 'prisma', target.file), output, 'utf8');
  console.log(`generated prisma/${target.file} (${target.provider})`);
}
