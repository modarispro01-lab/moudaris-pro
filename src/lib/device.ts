import crypto from 'node:crypto';
import { cookies } from 'next/headers';

/**
 * Anonymous teacher identity.
 *
 * The planner deliberately avoids teacher accounts. Each browser receives a
 * random, HttpOnly device identifier which scopes its saved plans. The value
 * is never exposed to client-side JavaScript and never used for advertising.
 */
export const DEVICE_COOKIE = 'mp_device';
const DEVICE_TTL_SECONDS = 60 * 60 * 24 * 365;

const DEVICE_PATTERN = /^[a-f0-9-]{36}$/i;

export function isValidDeviceId(value: string | undefined | null): value is string {
  return typeof value === 'string' && DEVICE_PATTERN.test(value);
}

export async function getDeviceId(): Promise<string | null> {
  const store = await cookies();
  const value = store.get(DEVICE_COOKIE)?.value;
  return isValidDeviceId(value) ? value : null;
}

/**
 * Reads the device cookie or creates one. Only call this from a Route Handler
 * or a Server Action, where Next.js allows cookies to be written.
 */
export async function ensureDeviceId(): Promise<string> {
  const store = await cookies();
  const existing = store.get(DEVICE_COOKIE)?.value;
  if (isValidDeviceId(existing)) return existing;

  const deviceId = crypto.randomUUID();
  store.set(DEVICE_COOKIE, deviceId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: DEVICE_TTL_SECONDS,
  });
  return deviceId;
}

export function deviceLabel(deviceId: string): string {
  return `جهاز ${deviceId.slice(0, 8)}`;
}
