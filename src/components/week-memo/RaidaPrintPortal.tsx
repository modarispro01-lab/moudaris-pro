"use client";

/* ============================================================
   بوابة طباعة الخرائط الذهنية — صفحة A4 أفقية لكل خريطة
   تُصيَّر خارج جذر الصفحة (body) ثم تُطلق نافذة الطباعة بعد
   تحميل كل الصور، وتُغلق تلقائياً عند انتهاء/إلغاء الطباعة.
   ============================================================ */

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export interface RaidaPrintPage {
  key: string;
  src: string;
  alt: string;
}

export interface RaidaPrintPortalProps {
  pages: RaidaPrintPage[] | null;
  onDone: () => void;
}

export default function RaidaPrintPortal({ pages, onDone }: RaidaPrintPortalProps) {
  const [mounted, setMounted] = useState(false);
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);
  useEffect(() => {
    setMounted(true);
  }, []);

  const active = mounted && pages && pages.length > 0 ? pages : null;

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    let timer: number | undefined;

    /* انتظر تحميل كل صور الخرائط قبل فتح نافذة الطباعة */
    const imgs = Array.from(
      document.querySelectorAll<HTMLImageElement>(".wm-raida-print-root img")
    );
    const waits = imgs.map((img) =>
      img.complete && img.naturalWidth > 0
        ? Promise.resolve()
        : new Promise<void>((resolve) => {
            img.addEventListener("load", () => resolve(), { once: true });
            img.addEventListener("error", () => resolve(), { once: true });
          })
    );

    const handleAfterPrint = () => onDoneRef.current();
    window.addEventListener("afterprint", handleAfterPrint);

    Promise.all(waits).then(() => {
      if (cancelled) return;
      timer = window.setTimeout(() => {
        if (!cancelled) window.print();
      }, 150);
    });

    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
      window.removeEventListener("afterprint", handleAfterPrint);
    };
  }, [active]);

  if (!active) return null;

  return createPortal(
    <div className="print-document wm-raida-print-root" dir="rtl">
      {active.map((page) => (
        <div className="wm-raida-print-page" key={page.key}>
          <img src={page.src} alt={page.alt} />
        </div>
      ))}
    </div>,
    document.body
  );
}
