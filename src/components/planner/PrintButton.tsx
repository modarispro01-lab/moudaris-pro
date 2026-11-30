'use client';

import { Printer } from 'lucide-react';

export default function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-extrabold text-white hover:bg-primary/90"
    >
      <Printer className="h-4 w-4" />
      طباعة / حفظ PDF من المتصفح
    </button>
  );
}
