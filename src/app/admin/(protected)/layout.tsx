import type { Metadata } from 'next';
import Link from 'next/link';
import { LogOut, ShieldCheck } from 'lucide-react';
import { requireAdmin } from '@/lib/auth';
import { logoutAction } from '@/app/admin/actions';
import AdminNav from '@/components/admin/AdminNav';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'لوحة الإدارة',
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      <aside className="w-full lg:w-72 lg:min-h-screen bg-primary text-white flex flex-col shadow-xl">
        <div className="p-5 border-b border-white/10">
          <Link href="/admin" className="flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-accent text-primary flex items-center justify-center font-extrabold text-lg">
              م
            </span>
            <span>
              <span className="block text-lg font-extrabold leading-5">
                Moudaris<span className="text-accent">Pro</span>
              </span>
              <span className="text-[11px] text-white/60 font-bold">لوحة الإدارة التربوية</span>
            </span>
          </Link>
          <div className="mt-4 flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-[11px] font-bold text-white/80">
            <ShieldCheck className="w-4 h-4 text-accent" />
            جلسة محمية — صلاحية إدارية
          </div>
        </div>

        <AdminNav />

        <div className="p-3 border-t border-white/10">
          <form action={logoutAction}>
            <button
              type="submit"
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold text-red-200 hover:bg-red-500/20 transition-all"
            >
              <LogOut className="w-4.5 h-4.5" />
              تسجيل الخروج
            </button>
          </form>
        </div>
      </aside>

      <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">{children}</main>
    </div>
  );
}
