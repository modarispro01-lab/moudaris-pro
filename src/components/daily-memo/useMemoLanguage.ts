"use client";

/* ============================================================
   Hook لغة المذكرة (العربية / الفرنسية) — إعداد مشترك بين
   المذكرة اليومية الاحترافية ومذكرة الأسبوع الكاملة.
   ============================================================ */

import { useCallback, useEffect, useState } from "react";
import {
  MEMO_LANGUAGE_KEY,
  normalizeMemoLanguage,
  readMemoLanguage,
  saveMemoLanguage,
  type MemoLanguage,
} from "@/lib/memo-language";

export function useMemoLanguage(): {
  lang: MemoLanguage;
  setLang: (next: MemoLanguage) => void;
} {
  const [lang, setLangState] = useState<MemoLanguage>("ar");

  useEffect(() => {
    setLangState(readMemoLanguage());
    const onStorage = (event: StorageEvent) => {
      if (event.key === MEMO_LANGUAGE_KEY) {
        setLangState(normalizeMemoLanguage(event.newValue));
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setLang = useCallback((next: MemoLanguage) => {
    setLangState(next);
    saveMemoLanguage(next);
  }, []);

  return { lang, setLang };
}
