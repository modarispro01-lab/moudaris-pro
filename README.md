# Moudaris Pro

منصة أدوات الأستاذ(ة) — Next.js 16 / React 19 / Tailwind 4 / Prisma 5.

النسخة الحالية تتضمن أداة **المذكرة اليومية** القائمة على التعليم الصريح، مع قاعدة بيانات، ومكتبة مذكرات، وتسلسل حصص، وتصدير PDF، وطباعة، ولوحة إدارة محمية.

## التشغيل المحلي

```bash
npm install
npm run db:sync
npm run db:generate:local
npm run db:push:local
npm run db:seed:local
npm run dev
```

- المخطط: <http://localhost:3000/tools/daily-lesson-plan>
- الإدارة: <http://localhost:3000/admin/login>

يتطلب التشغيل المحلي ملف `.env.local` بقاعدة SQLite محلية وبصمة كلمة مرور الإدارة. لا تلتزم هذا الملف أو ملف بيانات الدخول إلى Git.

## الأوامر

```bash
npm test              # 36 وحدة + 9 تكامل + 8 PDF
npx tsc --noEmit
npm run lint
npm run qa:data
npm run build
```

## التوثيق

- [تدقيق المشروع](docs/PROJECT_AUDIT.md)
- [المعمارية](docs/ARCHITECTURE.md)
- [مخطط قاعدة البيانات](docs/DATABASE_SCHEMA.md)
- [المصادر التعليمية](docs/EDUCATIONAL_SOURCES.md)
- [دليل استيراد البيانات](docs/DATA_IMPORT_GUIDE.md)
- [تقرير الاختبارات](docs/TEST_REPORT.md)
- [دليل المستخدم](docs/USER_GUIDE_AR.md)
- [خطة النشر](docs/DEPLOYMENT_PLAN.md)
- [سجل التطوير](docs/DEVELOPMENT_PROGRESS.md)
- [التقرير النهائي](docs/FINAL_PROJECT_REPORT.md)

## ملاحظة

هذه نسخة معاينة محلية. المحتوى الموروث موسوم `LEGACY_UNVERIFIED` وليس منهجاً رسمياً معتمداً. لم يُنشر أي تغيير على الموقع الحي أو قاعدة الإنتاج.
