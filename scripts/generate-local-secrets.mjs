#!/usr/bin/env node
/**
 * Creates local-only credentials for the development preview.
 * The generated files are gitignored. Never run this against production.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const password = 'MoudarisLocal-2026!';
const salt = crypto.randomBytes(16);
const hash = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
const secret = crypto.randomBytes(48).toString('hex');
const passwordHash = `scrypt$16384$8$1$${salt.toString('hex')}$${hash.toString('hex')}`;

const env = [
  '# Local-only environment. Never commit this file.',
  'DATABASE_URL="file:./dev.db"',
  `AUTH_SECRET="${secret}"`,
  `ADMIN_PASSWORD_HASH="${passwordHash}"`,
  'NEXT_PUBLIC_SITE_URL="http://localhost:3000"',
  '',
].join('\n');

fs.writeFileSync(path.join(root, '.env.local'), env, 'utf8');
fs.writeFileSync(
  path.join(root, '.local-admin-credentials.txt'),
  [
    'Moudaris Pro — local preview admin login',
    'URL: http://localhost:3000/admin/login',
    `Password: ${password}`,
    `Generated: ${new Date().toISOString()}`,
    '',
    'This password exists only in the local preview. Set a different',
    'ADMIN_PASSWORD_HASH in the production environment before deploying.',
    '',
  ].join('\n'),
  'utf8',
);

console.log('Wrote .env.local and .local-admin-credentials.txt');
console.log(`Local admin password: ${password}`);
