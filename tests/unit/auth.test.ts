import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  clearLoginFailures,
  createAdminSessionToken,
  loginRateLimit,
  recordLoginFailure,
  verifyAdminPassword,
  verifyAdminSessionToken,
} from '@/lib/auth';

function scryptHash(password: string): string {
  const salt = crypto.randomBytes(16);
  const expected = crypto.scryptSync(password, salt, 32, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$8$1$${salt.toString('hex')}$${expected.toString('hex')}`;
}

test('admin password verification accepts the correct password only', () => {
  const previous = process.env.ADMIN_PASSWORD_HASH;
  process.env.ADMIN_PASSWORD_HASH = scryptHash('Correct-Horse-2026!');
  try {
    assert.equal(verifyAdminPassword('Correct-Horse-2026!'), true);
    assert.equal(verifyAdminPassword('correct-horse-2026!'), false);
    assert.equal(verifyAdminPassword(''), false);

    process.env.ADMIN_PASSWORD_HASH = 'plain-text-password';
    assert.equal(verifyAdminPassword('plain-text-password'), false);

    process.env.ADMIN_PASSWORD_HASH = 'scrypt$bad$params';
    assert.equal(verifyAdminPassword('anything'), false);
  } finally {
    if (previous === undefined) delete process.env.ADMIN_PASSWORD_HASH;
    else process.env.ADMIN_PASSWORD_HASH = previous;
  }
});

test('signed admin session tokens reject tampering and expiry', () => {
  const token = createAdminSessionToken();
  assert.equal(verifyAdminSessionToken(token), true);
  assert.equal(verifyAdminSessionToken(undefined), false);
  assert.equal(verifyAdminSessionToken(''), false);
  assert.equal(verifyAdminSessionToken(`${token}x`), false);
  /* تعديل حرف أخير مختلف فعلاً: استبداله بـ A قد لا يغيّر شيئاً إن كان A أصلاً */
  const tampered = token.slice(0, -1) + (token.endsWith("A") ? "B" : "A");
  assert.equal(verifyAdminSessionToken(tampered), false);

  const [payload] = token.split('.');
  const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  data.exp = Math.floor(Date.now() / 1000) - 10;
  const expiredPayload = Buffer.from(JSON.stringify(data)).toString('base64url');
  assert.equal(verifyAdminSessionToken(`${expiredPayload}.${token.split('.')[1]}`), false);
});

test('login rate limiter blocks after repeated failures and resets', () => {
  const ip = `test-${crypto.randomUUID()}`;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    assert.equal(loginRateLimit(ip).allowed, true);
    recordLoginFailure(ip);
  }
  const blocked = loginRateLimit(ip);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds > 0);

  clearLoginFailures(ip);
  assert.equal(loginRateLimit(ip).allowed, true);
});
