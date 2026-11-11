'use server';

import { redirect } from 'next/navigation';
import { clearAdminSessionCookie } from '@/lib/auth';

export async function logoutAction(): Promise<void> {
  await clearAdminSessionCookie();
  redirect('/admin/login');
}
