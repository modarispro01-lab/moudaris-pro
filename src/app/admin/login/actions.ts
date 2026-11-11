'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  clearLoginFailures,
  loginRateLimit,
  recordLoginFailure,
  setAdminSessionCookie,
  verifyAdminPassword,
} from '@/lib/auth';

function clientIp(forwardedFor: string | null): string {
  return forwardedFor?.split(',')[0]?.trim() || 'local';
}

export async function loginAction(formData: FormData): Promise<void> {
  const password = String(formData.get('password') || '');
  const requestedNext = String(formData.get('next') || '/admin');
  const next = requestedNext.startsWith('/admin') && !requestedNext.startsWith('//')
    ? requestedNext
    : '/admin';
  const ip = clientIp((await headers()).get('x-forwarded-for'));

  const limit = loginRateLimit(ip);
  if (!limit.allowed) {
    redirect(`/admin/login?error=rate&retry=${limit.retryAfterSeconds}`);
  }

  if (!verifyAdminPassword(password)) {
    recordLoginFailure(ip);
    redirect(`/admin/login?error=invalid&next=${encodeURIComponent(next)}`);
  }

  clearLoginFailures(ip);
  await setAdminSessionCookie();
  redirect(next);
}
