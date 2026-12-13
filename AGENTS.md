<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->


---
# القواعد الدائمة المضافة (2026-11-01) — مشروع المذكرة اليومية modarispro.com

1. رد عليّ دائماً باللغة العربية، واجعل تعليقات الكود بالعربية أيضاً.
2. المشروع: تطبيق Next.js موجود في هذا المجلد، والمعاينة المحلية على المنفذ 3102.
3. احترم كتلة Next.js أعلاه: قبل تعديل أي API خاص بـ Next.js، راجع الدليل المقابل في node_modules/next/dist/docs/.
4. في خانة اليوم أعلى الصفحة: اعرض اليوم الدراسي (اليوم الأول، اليوم الثاني، ... اليوم السادس) وليس اسم اليوم (الأحد/الاثنين...).
5. قم بتعديلات محدودة ودقيقة: لا تعِد كتابة ملفات كاملة إلا إذا طلبت ذلك صراحة.
6. قبل إنهاء أي جلسة عمل: نفّذ git commit برسالة واضحة، ثم اكتب لي "ملخص تسليم": ما الذي أُنجز؟ ما الملفات المعدلة؟ ما الخطوة التالية؟
7. يُمنع النشر أو الرفع على الإنترنت منعاً باتاً قبل معاينتي وموافقتي الصريحة كتابياً.
8. إذا فشلت أداة أو نموذج، انسخ لي نص الخطأ كما هو واقترح نموذجاً بديلاً من مزوديّ (Groq أو OpenRouter).

---

# قواعد الجودة والدمج (2026-12-13) — إلزامية

9. **لا دفع مباشر إلى `main`**: كل تغيير عبر فرع قصير العمر + PR + معاينة Vercel.
10. **قبل أي دمج** يجب أن تنجح: `npm run build` و`npm run lint` و`npm run test:unit` و`npm run check:print-css`.
11. **بعد كل نشر** شغّل `node scripts/verify-critical.mjs` وتأكد من: بطاقات `/tools` الثلاث + شارات «🔒 خاص» + الوضع الداكن + حماية المسارات الخاصة (307 → `/gate`).
12. **الملفات الحساسة** (`src/app/globals.css`، `memo.css`، `week-memo.css`، `src/app/tools/page.tsx`، `next.config.ts`): لا تُعدّل دون فحص بصري/طباعة فعلي.
13. **أي عطل يصل الإنتاج** يُسجّل في `docs/REGRESSIONS.md` مع حارس يمنع تكراره.
14. **كل commit صغير ومحدد**، ولا يُترك عمل غير ملتزم بين الجلسات.
15. **قبل الدمج**: راجع أن عناصر الواجهة الموجودة لم تختفِ (قارن عدد البطاقات/الأقسام قبل وبعد).

