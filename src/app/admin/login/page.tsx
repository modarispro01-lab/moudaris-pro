import type { Metadata } from 'next';
import Link from 'next/link';
import { LockKeyhole, ShieldCheck, ArrowLeft, KeyRound } from 'lucide-react';
import { loginAction } from './actions';

export const metadata: Metadata = {
  title: 'دخول الإدارة',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; retry?: string; next?: string }>;
}) {
  const params = await searchParams;
  const error = params.error;
  const next = params.next || '/admin';

  return (
    <main dir="rtl" className="min-h-screen bg-slate-100 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <Link href="/" className="inline-flex items-center gap-2 text-primary font-extrabold text-2xl">
            <span className="text-accent">Moudaris</span> Pro
          </Link>
          <p className="text-sm text-slate-500 mt-2">لوحة إدارة المحتوى التربوي</p>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden">
          <div className="bg-primary px-7 py-6 text-white">
            <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center mb-4">
              <ShieldCheck className="w-6 h-6 text-accent" />
            </div>
            <h1 className="text-xl font-extrabold">دخول محمي</h1>
            <p className="text-sm text-white/70 mt-1">
              هذه المساحة مخصصة لإدارة الدروس والمصادر والتحقق من المحتوى.
            </p>
          </div>

          <form action={loginAction} className="p-7 space-y-4">
            <input type="hidden" name="next" value={next} />
            {error ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 font-bold">
                {error === 'rate'
                  ? `تم تجاوز عدد المحاولات. أعد المحاولة بعد ${params.retry || '15'} دقيقة.`
                  : 'كلمة المرور غير صحيحة. تحقق من الإعدادات المحلية.'}
              </div>
            ) : null}

            <div>
              <label htmlFor="password" className="block text-sm font-bold text-slate-700 mb-2">
                كلمة المرور
              </label>
              <div className="relative">
                <KeyRound className="w-5 h-5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  autoFocus
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 pr-11 text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  placeholder="••••••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 font-extrabold text-white hover:bg-primary/90 transition"
            >
              <LockKeyhole className="w-5 h-5" />
              دخول آمن
            </button>

            <p className="text-xs text-slate-400 leading-6 text-center">
              يتم تعيين كلمة المرور عبر متغير البيئة <code dir="ltr">ADMIN_PASSWORD_HASH</code>.
              لا تُحفظ كلمة المرور داخل الكود المصدري.
            </p>
          </form>
        </div>

        <div className="text-center mt-5">
          <Link href="/" className="inline-flex items-center gap-1 text-sm font-bold text-slate-500 hover:text-primary">
            <ArrowLeft className="w-4 h-4" />
            العودة إلى الموقع
          </Link>
        </div>
      </div>
    </main>
  );
}
