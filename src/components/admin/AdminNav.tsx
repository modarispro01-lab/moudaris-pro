'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  BookOpenCheck,
  Layers3,
  Library,
  ShieldCheck,
  ClipboardCheck,
  FileText,
  Newspaper,
  Home,
} from 'lucide-react';

const items = [
  { name: 'نظرة عامة', href: '/admin', icon: LayoutDashboard, exact: true },
  { name: 'الدروس والمراحل', href: '/admin/lessons', icon: BookOpenCheck },
  { name: 'المستويات والمواد', href: '/admin/taxonomy', icon: Layers3 },
  { name: 'المصادر والتحقق', href: '/admin/sources', icon: Library },
  { name: 'جودة البيانات', href: '/admin/data-quality', icon: ShieldCheck },
  { name: 'مذكرات الأساتذة', href: '/admin/plans', icon: ClipboardCheck },
  { name: 'الموارد', href: '/admin/resources', icon: FileText },
  { name: 'المستجدات', href: '/admin/articles', icon: Newspaper },
];

export default function AdminNav() {
  const pathname = usePathname();

  return (
    <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
      {items.map((item) => {
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold transition-all ${
              active
                ? 'bg-white/15 text-white shadow-inner'
                : 'text-white/70 hover:bg-white/10 hover:text-white'
            }`}
          >
            <item.icon className={`w-4.5 h-4.5 ${active ? 'text-accent' : ''}`} />
            {item.name}
          </Link>
        );
      })}
      <div className="pt-2 mt-2 border-t border-white/10">
        <Link
          href="/"
          className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold text-white/70 hover:bg-white/10 hover:text-white transition-all"
        >
          <Home className="w-4.5 h-4.5" />
          العودة إلى الموقع
        </Link>
      </div>
    </nav>
  );
}
