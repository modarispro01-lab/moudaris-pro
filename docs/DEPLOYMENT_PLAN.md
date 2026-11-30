# خطة النشر — Moudaris Pro

> **الحالة:** مخطّط تنفيذي غير مُنفَّذ.  
> **الموقع الحي `modarispro.com` وقاعدة الإنتاج لم يُلمسا.**  
> **الشرط:** موافقة صريحة من المالك قبل أي خطوة إنتاجية.

---

## 1. الهدف

نشر النسخة الجديدة من Moudaris Pro على Vercel مع PostgreSQL، مع الحفاظ على:

- الموقع التسويقي والأدوات الحالية؛
- أداة المذكرة اليومية الجديدة على `/tools/daily-lesson-plan`؛
- لوحة الإدارة المحمية على `/admin`؛
- بيانات تجريبية/موروثة موسومة بوضوح، أو بيانات رسمية إن وُفرت قبل النشر.

## 2. بوابات الموافقة

| البوابة | الشرط | المسؤول |
| --- | --- | --- |
| G1 — مراجعة المحتوى | اعتماد قائمة الدروس والمصادر أو قبول وسم «غير رسمي» | المالك/المشرف التربوي |
| G2 — مراجعة تقنية | نجاح البناء والاختبارات وتقرير الجودة | المطور |
| G3 — نشر تجريبي | نشر على `staging` أو Preview URL واختباره | المطور |
| G4 — النشر الرسمي | موافقة مكتوبة + نافذة نشر + نسخة احتياطية | المالك |
| G5 — ما بعد النشر | مراقبة 24–48 ساعة + خطة تراجع | المطور |

**لا تُنفَّذ G3–G5 قبل G1 وG2.**

## 3. المتطلبات المسبقة

### 3.1. حسابات وبنية

- مشروع Vercel مرتبط بالمستودع.
- قاعدة PostgreSQL (Neon/Supabase/RDS) مع SSL.
- متجر Vercel Blob (للموارد).
- نطاق `modarispro.com` مع إدارة DNS.
- نسخة احتياطية من قاعدة الإنتاج الحالية (إن وُجدت).

### 3.2. متغيرات البيئة على Vercel

| المتغير | القيمة | ملاحظات |
| --- | --- | --- |
| `DATABASE_URL` | `postgresql://…?sslmode=require` | Production/Preview |
| `AUTH_SECRET` | 32+ حرفاً عشوائياً | لا تعِد استخدام سر التطوير |
| `ADMIN_PASSWORD_HASH` | `scrypt$N$r$p$salt$hash` | كلمة مرور إنتاج مختلفة |
| `NEXT_PUBLIC_SITE_URL` | `https://modarispro.com` | للتحقق من Origin وSEO |
| `BLOB_READ_WRITE_TOKEN` | توكن Vercel Blob | لرفع الموارد |
| `NEXT_PUBLIC_ADSENSE_CLIENT` | معرف AdSense | اختياري |

> لا تضع أي سر في `NEXT_PUBLIC_*`. ولا ترفع `.env` أو `.env.local` إلى المستودع.

### 3.3. توليد بصمة كلمة مرور الإدارة

استخدم كلمة مرور قوية من مدير كلمات المرور، ثم ولّد البصمة محلياً:

```js
// node
const crypto = require('node:crypto');
const password = process.env.ADMIN_PASSWORD; // لا تكتبها في الأمر
const salt = crypto.randomBytes(16);
const N = 16384, r = 8, p = 1;
const hash = crypto.scryptSync(password, salt, 64, { N, r, p });
console.log(`scrypt$${N}$${r}$${p}$${salt.toString('hex')}$${hash.toString('hex')}`);
```

على PowerShell:

```powershell
$env:ADMIN_PASSWORD = Read-Host -AsSecureString | ConvertFrom-SecureString -AsPlainText
node -e "const c=require('node:crypto');const s=c.randomBytes(16);const h=c.scryptSync(process.env.ADMIN_PASSWORD,s,64,{N:16384,r:8,p:1});console.log('scrypt$16384$8$1$'+s.toString('hex')+'$'+h.toString('hex'))"
Remove-Item Env:ADMIN_PASSWORD
```

> في `.env.local` المحلي فقط، يجب هروب `$` كـ`\$` لأن Next يوسّع `$`. في Vercel أضف القيمة كما هي (أو حسب ما يتطلبه لوح Vercel). `src/lib/auth.ts` يتعامل مع الشكلين.

## 4. تجهيز قاعدة الإنتاج

### 4.1. أول نشر

```bash
# 1. توليد المخططات من القالب
npm run db:sync

# 2. توليد عميل PostgreSQL
npx prisma generate --schema prisma/schema.prisma

# 3. تطبيق المخطط
npx prisma db push --schema prisma/schema.prisma

# 4. استيراد البيانات (بعد موافقة)
node --env-file=.env.production --import tsx prisma/seed.ts

# 5. تقرير الجودة
npm run qa:data
```

### 4.2. النشرات اللاحقة

- أنشئ أول `prisma/migrations` ثم استخدم:
  ```bash
  npx prisma migrate deploy --schema prisma/schema.prisma
  ```
- لا تستخدم `db push` على قاعدة فيها بيانات حساسة إلا بعد مراجعة الفرق.
- خذ `pg_dump` قبل كل migration.

### 4.3. النسخ الاحتياطي

| التكرار | الأداة | الاحتفاظ |
| --- | --- | --- |
| يومي | `pg_dump` آلي | 30 يوماً |
| قبل كل نشر | نسخة يدوية | 90 يوماً |
| أسبوعي | نسخة خارج المنطقة | 12 أسبوعاً |

اختبر الاستعادة مرة واحدة على الأقل قبل الاعتماد.

## 5. البناء والنشر على Vercel

### 5.1. إعدادات المشروع

| الإعداد | القيمة |
| --- | --- |
| Framework | Next.js |
| Install Command | `npm install` |
| Build Command | `npm run build` |
| Output Directory | `.next` (افتراضي) |
| Node.js | 24.x (أو 22 LTS) |
| Region | أقرب منطقة للمستخدمين (مثلاً `cdg1`/`fra1`) |

`postinstall` يشغّل `prisma generate --schema prisma/schema.prisma`، لذا يجب أن يكون `DATABASE_URL` متاحاً أثناء البناء.

### 5.2. ملاحظة مهمة حول البناء المحلي

`next build` يحمّل `.env.local` إن وُجد. إذا كان `DATABASE_URL` فيه SQLite، فقد يظهر تحذير Prisma datasource أثناء توليد الصفحات الثابتة. هذا لا يحدث على Vercel لأن `.env.local` غير موجود والبيئة تستخدم PostgreSQL. للتحقق المحلي من بناء إنتاجي:

```powershell
Rename-Item .env.local .env.local.preview
$env:DATABASE_URL="postgresql://…"
npm run build
Rename-Item .env.local.preview .env.local
```

لا تشغّل هذا الأمر على قاعدة الإنتاج دون موافقة.

### 5.3. الخطوات

1. ارفع الفرع `feat/explicit-daily-planner` إلى مستودع بعيد (بعد مراجعة).
2. أنشئ Pull Request ومراجعة الكود.
3. اربط المشروع بـ Vercel.
4. أضف متغيرات البيئة (Production + Preview).
5. انشر Preview أولاً.
6. اختبر Preview URL وفق قائمة §7.
7. انشر Production.
8. راقب السجلات والأخطاء.

## 6. النطاق والتحويل

### 6.1. قبل التحويل

- تأكد من أن `modarispro.com` الحالي يعمل.
- خذ نسخة من إعدادات DNS.
- جهّز شهادة SSL (Vercel تلقائي).
- اختبر جميع الروابط القديمة، خاصة:
  - `/tools/daily-lesson-plan`
  - `/apps/moudhira.html`
  - `/admin`
  - `/resources`
  - `/actualites`

### 6.2. التحويل

1. أضف النطاق إلى مشروع Vercel.
2. حدّث سجلات DNS حسب تعليمات Vercel.
3. انتظر انتشار DNS وSSL.
4. تحقق من `https://modarispro.com` و`https://www.modarispro.com`.
5. أعد توجيه `www` إلى النطاق الأساسي أو العكس حسب السياسة.

### 6.3. التراجع

| المشكلة | الإجراء |
| --- | --- |
| خطأ في النشر | Rollback إلى النشر السابق من Vercel |
| خطأ في قاعدة البيانات | استعادة `pg_dump` السابق |
| خطأ في DNS | إعادة سجلات DNS السابقة |
| محتوى غير مناسب | أرشف/عطّل الدروس من الإدارة، أو ارجع للنشر السابق |

**هدف زمن الاستعادة:** أقل من 30 دقيقة.

## 7. قائمة اختبار ما بعد النشر

### 7.1. عام

- [ ] الصفحة الرئيسية تعمل وRTL سليم.
- [ ] `/tools` و`/resources` و`/actualites` تعمل.
- [ ] لا أخطاء 500 في السجلات.
- [ ] `robots.txt` و`sitemap.xml` صحيحان.
- [ ] شهادة SSL صالحة.
- [ ] الأداء المقبول (LCP < 2.5s على 4G).

### 7.2. المخطط

- [ ] `/tools/daily-lesson-plan` يفتح.
- [ ] الفهارس تُحمّل (مستويات، مواد، مصادر).
- [ ] اختيار درس يعرض خمس مراحل.
- [ ] حفظ مسودة يعمل ويظهر في المكتبة.
- [ ] تحديث مذكرة يُنشئ نسخة مراجعة.
- [ ] تكرار وحذف يعملان.
- [ ] سلسلة حصص تُنشئ العدد الصحيح.
- [ ] تفضيلات الجهاز تُحفظ وتُستعاد.
- [ ] تركيبة بلا دروس تعرض رسالة + مذكرة يدوية.
- [ ] PDF رسمي ومكثّف: A4، عربية، صفحتان، بلا قص.
- [ ] الطباعة: صفحتان، بلا صفحة فارغة.
- [ ] لا يُكشف معرّف الجهاز في PDF.

### 7.3. الإدارة

- [ ] `/admin` يحوّل إلى login عند غياب الجلسة.
- [ ] كلمة المرور الصحيحة تعمل، والخاطئة تُرفض.
- [ ] بعد 8 محاولات يظهر حظر.
- [ ] الدروس: بحث/فتح/تحرير/تفعيل.
- [ ] المصادر: تغيير الحالة.
- [ ] الموارد: رفع PDF صالح، ورفض EXE/ملف كبير.
- [ ] المذكرات: عرض وتغيير الحالة.
- [ ] تقرير الجودة يعمل ويُحمّل JSON.
- [ ] `AuditLog` يُسجّل العمليات.

### 7.4. الأمان

- [ ] لا أسرار في صفحات العميل.
- [ ] كوكي الإدارة `HttpOnly` و`Secure`.
- [ ] طلب تعديل من أصل مختلف يُرفض.
- [ ] محاولة قراءة مذكرة جهاز آخر تُرجع 404.
- [ ] `npm audit` نظيف.
- [ ] لا `console.log` لبيانات حساسة.

## 8. المراقبة

| المقياس | الأداة | التنبيه |
| --- | --- | --- |
| أخطاء 5xx | Vercel Logs | أي ارتفاع |
| زمن الاستجابة | Vercel Analytics | p95 > 2s |
| فشل الدخول | سجلات/عدّاد | 20+ في 15 دقيقة |
| حجم قاعدة البيانات | مزود Postgres | > 80% من الخطة |
| فشل PDF | سجلات | أي خطأ متكرر |
| حدود Blob | Vercel | > 80% |

## 9. المخاطر الخاصة بالنشر

| الخطر | التخفيف |
| --- | --- |
| محتوى غير رسمي يُنشر كمنهج | وسم صريح + مراجعة G1 + إمكانية إخفاء الدروس |
| خطأ في migration | `pg_dump` + staging + مراجعة |
| ملفات الخطوط غير مضمنة في serverless | `outputFileTracingIncludes` في `next.config.ts` (مضاف) |
| انتهاء صلاحية توكن Blob | مراقبة + تدوير |
| حدود rate limit في الذاكرة | استبدالها بمخزن مشترك قبل التوسع |
| اختلاف SQLite/Postgres | اختبار staging على Postgres قبل النشر |
| نسخ `.env` بالخطأ | `.gitignore` + فحص PR + تدوير الأسرار |

## 10. ما لم يُنفَّذ

- لم يُنشر أي شيء على Vercel.
- لم يُعدَّل DNS.
- لم تُكتب أي بيانات على قاعدة الإنتاج.
- لم يُنشأ `prisma/migrations`.
- لم تُوقَّع موافقة المحتوى (G1).

## 11. قرار المالك المطلوب

قبل التنفيذ، يلزم قرار صريح في ثلاثة أمور:

1. **المحتوى:** هل تُنشر البيانات الموروثة موسومة كغير رسمية، أم ننتظر دروساً رسمية؟
2. **النطاق:** هل النشر على `modarispro.com` مباشرة أم على `staging.modarispro.com` أولاً؟
3. **التوقيت:** نافذة النشر والمسؤول عن المراقبة والتراجع.

بعد الإجابة، تُنفَّذ البوابات G3–G5 بالترتيب.
