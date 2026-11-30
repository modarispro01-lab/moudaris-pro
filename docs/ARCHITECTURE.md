# معمارية Moudaris Pro

> **الإصدار:** Next.js 16.4.3 / React 19 / Tailwind 4 / Prisma 5.22 / Node.js 24  
> **آخر تحديث:** 25 أكتوبر 2026

---

## 1. نظرة عامة

Moudaris Pro تطبيق ويب عربي (RTL) متكامل، يجمع موقعاً تعليمياً وأدوات للأستاذ(ة) ومخطّط مذكرات يومية ولوحة إدارة. المخطّط هو الجزء الجديد المحوري: يقرأ الدروس من قاعدة بيانات، يبني منها خمس مراحل تعليم صريح، يسمح بتحريرها، يحفظها بنسخ مراجعة، ثم يصدّرها PDF أو يطبعها.

المبدأ الحاكم: **المحتوى من قاعدة البيانات، لا من الذكاء الاصطناعي**. لا يوجد استدعاء لأي خدمة توليد نصوص. كل نشاط في المرحلة إما منقول من بطاقة الدرس أو موسوم بأن المصدر لم يرده.

```mermaid
flowchart LR
  A[أستاذ/ة] -->|متصفح RTL| B[Next.js App Router]
  B --> C[واجهات API]
  C --> D[خدمة المذكرات]
  D --> E[(PostgreSQL / SQLite)]
  D --> F[محرك التعليم الصريح]
  B --> G[مولّد PDF]
  G --> H[Amiri + تنسيق عربي]
  B --> I[طباعة HTML]
  A -->|كوكي جهاز HttpOnly| C
  J[مشرف] -->|جلسة HMAC| K[لوحة الإدارة]
  K --> E
```

## 2. طبقات التطبيق

| الطبقة | المسارات | المسؤولية |
| --- | --- | --- |
| العرض | `src/app/**`, `src/components/**` | صفحات RTL، نماذج، معاينة، طباعة |
| الواجهات | `src/app/api/**` | JSON، تحقق، حدود، أخطاء موحّدة |
| الخدمة | `src/lib/plans.ts`, `src/lib/dataQuality.ts` | منطق المذكرات والتسلسلات والتقارير |
| التربوي | `src/lib/pedagogy/**` | المراحل الخمس وتوزيع المدد |
| البيانات | `src/lib/prisma.ts`, `prisma/**` | Prisma Client والمخطط والبذور |
| الأمان | `src/lib/auth.ts`, `src/lib/device.ts`, `src/lib/api.ts`, `src/lib/uploads.ts` | مصادقة، هوية جهاز، CSRF، حدود، ملفات |
| PDF | `src/lib/pdf/**` | تنسيق عربي ورسم A4 |
| الإدارة | `src/app/admin/(protected)/**` | مراجعة الدروس والمصادر والمذكرات |

## 3. مسار المذكرة اليومية

### 3.1. التحميل الأول

1. `GET /tools/daily-lesson-plan` يعرض `PlannerWorkspace` (Client Component).
2. الواجهة تطلب `GET /api/catalog`:
   - المستويات والمواد والسنوات؛
   - عدد الدروس لكل تركيبة؛
   - المسارات المتاحة؛
   - المصادر وحالة التحقق؛
   - تفضيلات الجهاز إن وُجدت؛
   - عدد مذكرات الجهاز.
3. يُنشأ كوكي `mp_device` عند أول طلب كتابة (UUID عشوائي، HttpOnly، سنة).

### 3.2. اختيار الدرس

1. `GET /api/lessons?levelId=…&subjectId=…&pathway=…&q=…`
2. الخدمة تُرجع الدروس مع المصدر والوحدة والمراحل.
3. إن لم توجد دروس:
   - `available: false` ورسالة عربية صريحة؛
   - `alternatives.byLevel` و`bySubject` تقترح تركيبات بديلة؛
   - الواجهة تعرض خيار «مذكرة يدوية» بدل اختلاق درس.

### 3.3. التوليد والحفظ

```mermaid
sequenceDiagram
  participant U as الواجهة
  participant A as POST /api/plans
  participant S as plans.createPlan
  participant P as محرك التعليم الصريح
  participant D as قاعدة البيانات
  U->>A: context + lessonId أو manual + phases
  A->>A: Zod + Origin + rate limit
  A->>S: طلب مُتحقَّق
  S->>D: تحقق من المستوى/المادة/الدرس
  S->>P: بناء خمس مراحل إن لم تُرسل
  P-->>S: مراحل + مدد مجموعها = المدة
  S->>D: DailyPlan + DailyPlanPhase + PlanRevision
  D-->>S: المذكرة الكاملة
  S-->>U: PlanDto + sourceSnapshot
```

- وضع `lesson`: ينسخ عنوان الدرس وهدفه وكفايته ومكتسباته ووسائله ومراحله. المصدر يُحفظ في `sourceSnapshot` أيضاً.
- وضع `manual`: ينشئ خمس مراحل **فارغة** بعناوينها ومددها، مع ملاحظة أن الحقل يُستكمل يدوياً.
- كل إنشاء أو تحديث يضيف `PlanRevision` برقم متزايد ولقطة JSON.

### 3.4. التحرير والتكرار

- `PATCH /api/plans/:id` يحدّث الحقول أو المراحل. عند إرسال المراحل تُحذف القديمة وتُعاد إنشاؤها في معاملة واحدة، مع `isModified: true`.
- لا يمكن تغيير مستوى/مادة مذكرة مرتبطة بدرس من المقرر (حماية الاتساق).
- `POST /api/plans/:id/duplicate` ينسخ المذكرة ومراحلها كمسودة جديدة بعنوان «(نسخة)».
- `DELETE /api/plans/:id` يحذف مذكرة الجهاز فقط.
- كل العمليات مقيّدة بـ `deviceId`؛ لا يمكن لجهاز قراءة أو تعديل مذكرة جهاز آخر.

### 3.5. التسلسل متعدد الحصص

`POST /api/plans/sequence` يأخذ 1–20 درساً من نفس المستوى/المادة، ثم:

- يرتّبها بترتيب الاختيار؛
- يحسب التاريخ: نفس اليوم أو `startDate + index × spacingDays`؛
- يزيد رقم الحصة، ويحسب الأسبوع `weekStart + floor(index / 5)`؛
- ينشئ مذكرة ومراجعة لكل حصة داخل معاملة مستقلة.

### 3.6. التفضيلات

`PUT /api/preferences` يحفظ اسم الأستاذ والمؤسسة والجهة والمديرية والسنة والقالب والمدة في `TeacherProfile` المرتبط بالجهاز. لا حساب ولا بريد إلكتروني.

## 4. محرك التعليم الصريح

المراحل الخمس الثابتة:

| # | المفتاح | العنوان العربي | الوزن التقريبي |
| --- | --- | --- | --- |
| 1 | `PREPARATION` | التهيئة واستحضار المكتسبات | 14% |
| 2 | `MODELING` | النمذجة — أنا أفعل | 24% |
| 3 | `GUIDED_PRACTICE` | الممارسة الموجهة — نحن نفعل | 28% |
| 4 | `INDEPENDENT_PRACTICE` | الممارسة المستقلة — أنتم تفعلون | 18% |
| 5 | `ASSESSMENT_REMEDIATION` | التقويم والدعم والمعالجة | 16% |

`allocatePhaseDurations(total)`:

- يضمن 5 دقائق لكل مرحلة، فالحد الأدنى للجلسة 25 دقيقة؛
- يوزّع الباقي بالأوزان أعلاه؛
- يوزّع الدقائق المتبقية حسب أكبر كسر، فيبقى المجموع مساوياً تماماً للمدة المطلوبة؛
- النتيجة حتمية وقابلة للاختبار.

`buildPhasesFromLesson` يستخدم حقول المصدر (`routine`, `numbers`, `ops`, `game`, `independent`, `objective`, `materials`) ويعيد صياغتها هيكلياً. عند غياب حقل يضع نصاً صريحاً مثل «لم ترد تفاصيل في المصدر — يُستكمل من طرف الأستاذ(ة)». الدروس الفرنسية تحتفظ بتعليمة المتعلم بالفرنسية.

## 5. واجهات API

| الطريقة | المسار | الوظيفة | الحماية |
| --- | --- | --- | --- |
| GET | `/api/catalog` | الفهارس والتفضيلات والعدادات | جهاز |
| GET | `/api/lessons` | دروس مستوى/مادة + بدائل | عام |
| GET | `/api/plans` | مذكرات الجهاز + فلاتر | جهاز |
| POST | `/api/plans` | إنشاء مذكرة | جهاز + Origin + حد |
| GET | `/api/plans/:id` | مذكرة واحدة | جهاز |
| PATCH | `/api/plans/:id` | تحديث | جهاز + Origin + حد |
| DELETE | `/api/plans/:id` | حذف | جهاز + Origin + حد |
| POST | `/api/plans/:id/duplicate` | تكرار | جهاز + Origin + حد |
| POST | `/api/plans/sequence` | تسلسل | جهاز + Origin + حد |
| PUT | `/api/preferences` | حفظ التفضيلات | جهاز + Origin |
| GET | `/api/plans/:id/pdf?template=formal\|compact` | PDF | مالك الجهاز أو مشرف |
| GET | `/api/admin/data-quality?download=1` | تقرير جودة | مشرف |

كل الاستجابات `Cache-Control: no-store`، والأخطاء الموحّدة `{ ok: false, error, details? }` لا تكشف تفاصيل داخلية.

## 6. PDF والطباعة

### 6.1. PDFKit

- مقاس A4: `595.28 × 841.89` نقطة، هامش 36 نقطة.
- خطّا Amiri مضمّنان من `src/assets/fonts/`.
- `src/lib/pdf/arabic.ts`:
  - تشكيل الحروف العربية عبر `arabic-reshaper`؛
  - ترتيب Bidi عبر `bidi-js`؛
  - تقسيم الأسطر على مستوى الكلمة مع احترام الأسطر الصريحة والكلمات الطويلة.
- الجداول تُرسم يدوياً مع رؤوس متكررة عند الانتقال لصفحة جديدة.
- التذييل يُرسم بعد استرخاء الهامش السفلي لتجنّب إنشاء صفحات فارغة.
- لا يُكتب معرّف الجهاز في بيانات PDF الوصفية.

### 6.2. القالبان

| القالب | الصفحة 1 | الصفحة 2 |
| --- | --- | --- |
| `formal` | ترويسة، بيانات، بطاقة الدرس، جدول المراحل الخمس | التقويم والمعالجة، تنبيه المصدر، ملاحظات المفتش، التوقيعات |
| `compact` | ترويسة، بيانات، بطاقة الدرس، أول 4 بطاقات مراحل | المرحلة الخامسة، التقويم والمعالجة، التنبيه، الملاحظات، التوقيعات |

فصل الصفحتين مقصود: يمنح الصفحة الأولى شكلاً رسمياً قابلاً للتسليم، ويحفظ الصفحة الثانية للتوقيع والملاحظات.

### 6.3. الطباعة HTML

`/tools/daily-lesson-plan/print/:id?template=formal|compact` يعرض نفس المحتوى بـ Tailwind. قواعد `@media print` في `src/app/globals.css`:

- `@page { size: A4; margin: 0 }`؛
- إخفاء عناصر التحكم `.print-hide`؛
- فواصل صفحات محددة `.print-break-before`؛
- تذييل ثابت `.print-footer`؛
- عدم إخفاء `body > *` globally حتى لا تختفي الصفحة.

## 7. لوحة الإدارة

- `/admin/login` — نموذج كلمة مرور، حد محاولات، إعادة توجيه آمنة داخل `/admin` فقط.
- `/admin` — إحصاءات وروابط سريعة.
- `/admin/lessons` — بحث وفلترة، إنشاء درس، تفعيل/تعطيل.
- `/admin/lessons/:id` — تحرير البطاقة والمراحل الخمس.
- `/admin/taxonomy` — المستويات والمواد (إضافة/إعادة تسمية/حذف الآمن).
- `/admin/sources` — حالة التحقق والترخيص والملاحظات.
- `/admin/resources` — رفع موارد مع تحقق صيغة/حجم/بصمة.
- `/admin/plans` و`/admin/plans/:id` — مراجعة مذكرات الأجهزة وتغيير الحالة.
- `/admin/data-quality` — تقرير جودة قابل للتنزيل.

كل Server Action يبدأ بـ `requireAdmin()`، ويكتب `AuditLog` للعمليات الحساسة.

## 8. نموذج الأمان

| التهديد | الضابط |
| --- | --- |
| وصول غير مصرح للإدارة | scrypt + جلسة HMAC + HttpOnly + SameSite + `requireAdmin` في كل مسار/إجراء |
| CSRF | SameSite=Lax + فحص Origin للطلبات المُعدِّلة |
| حقن SQL | Prisma parametrized queries، لا SQL خام |
| XSS | React escaping، لا `dangerouslySetInnerHTML` إلا JSON-LD مُولّد من بيانات ثابتة |
| رفع ملفات خطرة | قائمة صيغ + حجم + magic bytes + اسم خادم |
| استنزاف الطلبات | حد كتابة 60/10 دقائق + حد دخول 8/15 دقيقة |
| تسريب أسرار | `.env*` غير متتبعة، لا كلمة مرور نصية، تدوير عبر البيئة |
| SSRF | لا يجلّب الخادم أي URL يقدّمه المستخدم؛ روابط المصادر بيانات وصفية فقط |
| تسريب مذكرات | كل استعلام مذكرة مقيّد بـ `deviceId` أو جلسة مشرف |
| PDF ضخم | حدود طول الحقول + قصّ آمن + حد الطلب 512KB |

**ملاحظة:** حدود المعدل في الذاكرة مناسبة لنسخة واحدة. عند التوسع أفقياً يجب استبدالها بمخزن مشترك.

## 9. البيانات والمخطط المزدوج

```mermaid
flowchart TD
  T[prisma/schema.template.prisma] -->|db:sync| P[prisma/schema.prisma<br/>PostgreSQL]
  T -->|db:sync| L[prisma/schema.local.prisma<br/>SQLite]
  P -->|prisma generate| C1[Prisma Client للإنتاج]
  L -->|db:generate:local| C2[Prisma Client للمعاينة]
```

- لا تُحرَّر المخططات المولّدة يدوياً.
- `postinstall` يولد عميل PostgreSQL (الافتراضي للإنتاج).
- قبل التطوير المحلي: `npm run db:generate:local`.
- `npm test` يشغّل `pretest` لتوليد العميل المحلي تلقائياً.
- الفرق الوحيد بين المخططين هو `provider`، ما عدا اختلافات الأنواع التي يدعمها SQLite.

## 10. بنية المجلدات

```text
src/
  app/
    api/                     واجهات JSON
    admin/
      login/                 دخول مشرف
      (protected)/           لوحة محمية
    tools/daily-lesson-plan/ المخطط + الطباعة
    ...                      الموقع التسويقي والأدوات الأخرى
  components/
    planner/                 واجهة المخطط
    admin/                   تنقل الإدارة
    timetable/               أداة استعمال الزمن (موروثة)
  lib/
    api.ts auth.ts device.ts validation.ts uploads.ts
    plans.ts dataQuality.ts prisma.ts
    pedagogy/                محرك التعليم الصريح
    pdf/                     تنسيق ورسم PDF
  assets/fonts/              Amiri + OFL
prisma/
  schema.template.prisma     المصدر
  schema.prisma              Postgres
  schema.local.prisma        SQLite
  seed.ts                    البذور
  dev.db                     قاعدة المعاينة المحلية
data/
  curriculum/                المصفوفة الموروثة
  sources/manifest.json      سجل المصادر
scripts/                     توليد المخطط، الجودة، PDF→PNG
tests/                       unit / integration / pdf
docs/                        التوثيق والتقارير
```

## 11. التشغيل والبيئة

| المتغير | الاستخدام | إلزامي |
| --- | --- | --- |
| `DATABASE_URL` | SQLite محلي أو PostgreSQL إنتاج | نعم |
| `AUTH_SECRET` | توقيع جلسة المشرف (32+ حرفاً) | نعم للإدارة |
| `ADMIN_PASSWORD_HASH` | بصمة scrypt لكلمة مرور المشرف | نعم للإدارة |
| `NEXT_PUBLIC_SITE_URL` | أصل الموقع للتحقق من Origin وروابط SEO | مُستحسن |
| `BLOB_READ_WRITE_TOKEN` | رفع موارد الإدارة | اختياري |
| `NEXT_PUBLIC_ADSENSE_CLIENT` | إعلانات الموقع | اختياري |

الأوامر:

```bash
npm run dev:local     # مزامنة المخطط + توليد العميل المحلي + تشغيل
npm run build         # توليد عميل Postgres + بناء الإنتاج
npm test              # وحدة + تكامل + PDF
npm run qa:data       # تقرير جودة البيانات
npm run pdf:preview   # عينات PDF
```

## 12. حدود معروفة

- لا توليد بالذكاء الاصطناعي، ولا بحث دلالي؛ المحرك حتمي.
- لا حسابات أساتذة؛ المذكرات مرتبطة بالمتصفح. مسح الكوكي يعني فقدان الوصول للمذكرات القديمة.
- لا مزامنة بين الأجهزة.
- لا محرر غني (WYSIWYG)؛ الحقول نصية متعددة الأسطر.
- لا اعتماد رسمي للمحتوى؛ الوسم `LEGACY_UNVERIFIED` مقصود.
- لا اختبارات E2E آلية متصفح في المستودع؛ التحقق البصري يدوي موثّق.
