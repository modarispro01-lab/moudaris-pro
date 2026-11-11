# مخطط قاعدة البيانات — Moudaris Pro

> **المصدر الوحيد:** `prisma/schema.template.prisma`  
> **المولّد:** `npm run db:sync`  
> **المخرجات:** `prisma/schema.prisma` (PostgreSQL) و`prisma/schema.local.prisma` (SQLite)  
> **ORM:** Prisma 5.22  
> **آخر تحديث:** 25 أكتوبر 2026

---

## 1. لماذا مخطط واحد بمخرجين؟

المعاينة المحلية تستخدم SQLite لأنها بلا خادم وبلا تكلفة. الإنتاج على Vercel يستخدم PostgreSQL. لإبقاء السلوك متطابقاً، يُكتب المخطط مرة واحدة في `schema.template.prisma`، ويستبدل سكربت `scripts/sync-prisma-schema.mjs` قيمة `provider` فقط:

```prisma
datasource db {
  provider = "__PROVIDER__"
  url      = env("DATABASE_URL")
}
```

لا تُحرَّر `schema.prisma` أو `schema.local.prisma` يدوياً؛ أي تعديل يدوي سيُفقد عند المزامنة التالية.

> **تنبيه:** بعض أنواع PostgreSQL غير مدعومة في SQLite (مثل `Json` و`Enum` و`@db.Text`). لذلك تستخدم جميع الحالات والقوالب حقول `String` مع تحقق Zod، مما يحافظ على توافق المخططين.

## 2. مجموعات النماذج

| المجموعة | النماذج |
| --- | --- |
| المحتوى الموروث | `Level`, `Subject`, `Resource`, `Article` |
| التنظيم الأكاديمي | `AcademicYear`, `Region`, `Directorate`, `School`, `TeacherProfile` |
| المصادر والمنهج | `LessonSource`, `CurriculumUnit`, `Lesson`, `LessonPhase` |
| المذكرات | `DailyPlan`, `DailyPlanPhase`, `PlanRevision` |
| التتبع | `ImportBatch`, `AuditLog` |

## 3. النماذج بالتفصيل

### 3.1. `Level`

| الحقل | النوع | القيود |
| --- | --- | --- |
| `id` | Int | مفتاح أساسي، autoincrement |
| `name` | String | فريد |
| `createdAt` | DateTime | افتراضي now |

علاقات: `resources[]`, `lessons[]`, `units[]`, `plans[]`.

### 3.2. `Subject`

| الحقل | النوع | القيود |
| --- | --- | --- |
| `id` | Int | مفتاح أساسي |
| `name` | String | فريد |
| `createdAt` | DateTime | now |

علاقات: `resources[]`, `lessons[]`, `units[]`, `plans[]`.

### 3.3. `Resource`

مورد تعليمي قابل للتنزيل (PDF/Word/Excel/PowerPoint).

| الحقل | النوع | ملاحظات |
| --- | --- | --- |
| `id` | String | cuid |
| `title` | String | |
| `slug` | String | فريد |
| `description` | String | |
| `fileType` | String | PDF/Word/Excel/PowerPoint |
| `fileUrl` | String? | رابط Vercel Blob |
| `isPremium` | Boolean | افتراضي false |
| `price` | Float | افتراضي 0 |
| `downloads`, `views` | Int | عدادات |
| `levelId`, `subjectId` | Int | مفاتيح خارجية |
| `createdAt`, `updatedAt` | DateTime | |

فهارس: `[levelId, subjectId]`.

### 3.4. `Article`

مقالات الموقع. `id` cuid، `slug` فريد، `title`, `category`, `content`, `publishedAt`, `createdAt`, `updatedAt`.

### 3.5. `AcademicYear`

| الحقل | النوع | ملاحظات |
| --- | --- | --- |
| `id` | String | cuid |
| `label` | String | فريد، مثل `2026/2027` |
| `startsOn`, `endsOn` | DateTime? | |
| `isActive` | Boolean | سنة نشطة واحدة منطقياً |

### 3.6. `Region` / `Directorate` / `School`

- `Region`: `name` فريد، `code?`، علاقة `directorates[]`.
- `Directorate`: `name`, `regionId`, فريد `[regionId, name]`، حذف متسلسل مع المنطقة.
- `School`: `name`, `code?`, `directorateId?` (SetNull)، فريد `[directorateId, name]`.

هذه النماذج مهيأة للتوسع الإداري، لكن شاشة المخطط الحالية تستخدم حقولاً نصية للجهة/المديرية/المؤسسة بدل قوائم مرتبطة، حفاظاً على بساطة الإدخال.

### 3.7. `TeacherProfile`

هوية مجهولة مرتبطة بالجهاز، بلا بريد أو كلمة مرور.

| الحقل | النوع | ملاحظات |
| --- | --- | --- |
| `id` | String | cuid |
| `deviceId` | String | فريد، UUID من كوكي HttpOnly |
| `fullName`, `schoolName`, `regionName`, `directorateName`, `academicYear` | String? | تفضيلات |
| `defaultTemplate` | String | `formal` أو `compact` |
| `defaultDuration` | Int | 25–240 |
| `createdAt`, `updatedAt` | DateTime | |

علاقة: `plans[]`.

### 3.8. `LessonSource`

سجل المصدر التعليمي وحالة التحقق.

| الحقل | النوع | ملاحظات |
| --- | --- | --- |
| `id` | String | cuid (البذور تستخدم `src_*`) |
| `title` | String | |
| `url` | String? | رابط Google Drive أو غيره، وصفي فقط |
| `fileId` | String? | معرف Drive |
| `publisher` | String? | |
| `provenance` | String | `LEGACY`, `TEACHER_AUTHORED`, `MINISTRY`, `UNKNOWN` |
| `verificationStatus` | String | `VERIFIED`, `PARTIALLY_VERIFIED`, `SOURCE_METADATA_ONLY`, `LEGACY_UNVERIFIED`, `UNVERIFIED` |
| `licenseNote` | String? | |
| `retrievedAt`, `verifiedAt` | DateTime? | |
| `checksum` | String? | SHA-256 للملف |
| `notes` | String? | تفاصيل الاستخراج |
| `createdAt` | DateTime | |

فهارس: `verificationStatus`, `provenance`. علاقات: `units[]`, `lessons[]`, `importBatches[]`.

### 3.9. `CurriculumUnit`

وحدة/فترة ضمن مستوى ومادة.

| الحقل | النوع | ملاحظات |
| --- | --- | --- |
| `id` | String | cuid |
| `levelId`, `subjectId` | Int | Restrict |
| `title` | String | |
| `periodNumber` | Int | افتراضي 0 |
| `weekStart`, `weekEnd` | Int? | |
| `pathway` | String | افتراضي `""` |
| `order` | Int | |
| `sourceId` | String? | SetNull |
| `verificationStatus` | String | |
| `createdAt` | DateTime | |

قيد فريد: `[levelId, subjectId, periodNumber, title, pathway]`. فهارس: `[levelId, subjectId]`, `[sourceId]`.

### 3.10. `Lesson`

بطاقة الدرس، وهي أساس التوليد.

| الحقل | النوع | ملاحظات |
| --- | --- | --- |
| `id` | String | cuid |
| `levelId`, `subjectId` | Int | Restrict |
| `unitId` | String? | SetNull |
| `pathway` | String | افتراضي «المسار الواحد» |
| `lessonNumber` | Int | |
| `title` | String | |
| `objective`, `competency`, `prerequisites`, `materials` | String? | |
| `durationMinutes` | Int | افتراضي 60 |
| `pageRef` | String? | مرجع الصفحة |
| `sourceId` | String? | SetNull |
| `verificationStatus` | String | افتراضي `UNVERIFIED` |
| `origin` | String | `IMPORTED`, `LEGACY_IMPORT`, `MANUAL` |
| `contentVersion` | Int | يزيد عند التحرير |
| `isActive` | Boolean | افتراضي true |
| `createdAt`, `updatedAt` | DateTime | |

قيد فريد: `[levelId, subjectId, pathway, lessonNumber]`.  
فهارس: `[levelId, subjectId]`, `verificationStatus`, `title`, `sourceId`.

### 3.11. `LessonPhase`

مراحل الدرس الخمس (أو أكثر عند التحرير الإداري).

| الحقل | النوع | ملاحظات |
| --- | --- | --- |
| `id` | String | cuid |
| `lessonId` | String | Cascade |
| `phase` | String | أحد مفاتيح التعليم الصريح |
| `titleAr` | String | |
| `teacherActivity`, `learnerActivity` | String | |
| `durationMinutes` | Int | افتراضي 10 |
| `order` | Int | |
| `origin` | String | `DERIVED`, `MANUAL`, `SOURCE`, `SUGGESTED` |
| `notes` | String? | |

قيد فريد: `[lessonId, order]`؛ فهرس `[lessonId]`.

### 3.12. `DailyPlan`

المذكرة المحفوظة.

| الحقل | النوع | ملاحظات |
| --- | --- | --- |
| `id` | String | cuid |
| `deviceId` | String | مالك الجهاز |
| `teacherProfileId` | String? | SetNull |
| `academicYear` | String | |
| `regionName`, `directorateName`, `schoolName`, `teacherName` | String? | |
| `levelId`, `subjectId` | Int | Restrict |
| `lessonId` | String? | SetNull |
| `pathway` | String? | |
| `weekNumber`, `sessionNumber`, `lessonNumber` | Int? | |
| `planDate` | DateTime | UTC midnight |
| `durationMinutes` | Int | 25–240 |
| `title` | String | |
| `objective`, `competency`, `prerequisites`, `materials` | String? | |
| `assessment`, `remediation`, `notes` | String? | |
| `template` | String | `formal` / `compact` |
| `status` | String | `DRAFT` / `VALIDATED` / `ARCHIVED` |
| `sourceSnapshot` | String? | JSON لقطة المصدر |
| `contentOrigin` | String | `SOURCE` / `MANUAL` |
| `createdAt`, `updatedAt` | DateTime | |

فهارس: `[deviceId, planDate]`, `[levelId, subjectId]`, `status`, `lessonId`.

> `APPROVED` ليست حالة صالحة. الحالات الثلاث فقط أعلاه، ويُفرض ذلك في Zod وواجهة الإدارة.

### 3.13. `DailyPlanPhase`

نسخة المرحلة داخل المذكرة، مستقلة عن `LessonPhase` حتى يتحرر الأستاذ من تغييرات المنهج لاحقاً.

| الحقل | النوع | ملاحظات |
| --- | --- | --- |
| `id` | String | cuid |
| `planId` | String | Cascade |
| `phase`, `titleAr`, `teacherActivity`, `learnerActivity`, `durationMinutes`, `order` | | كما في مرحلة الدرس |
| `source` | String | `SOURCE` / `MANUAL` / `DERIVED` |
| `isModified` | Boolean | true بعد تحرير المرحلة |
| `notes` | String? | |

قيد فريد: `[planId, order]`؛ فهرس `[planId]`.

### 3.14. `PlanRevision`

سجل تدقيق داخلي لكل إنشاء/تحديث.

| الحقل | النوع | ملاحظات |
| --- | --- | --- |
| `id` | String | cuid |
| `planId` | String | Cascade |
| `version` | Int | يبدأ من 1 |
| `snapshot` | String | JSON كامل للمذكرة والمصدر |
| `changeNote` | String? | |
| `createdAt` | DateTime | |

قيد فريد: `[planId, version]`؛ فهرس `[planId]`.

### 3.15. `ImportBatch`

سجل استيراد.

| الحقل | النوع |
| --- | --- |
| `id` | String |
| `sourceId` | String? (SetNull) |
| `status` | String (`COMPLETED`...) |
| `total`, `imported`, `skipped` | Int |
| `errors` | String? |
| `startedAt`, `completedAt` | DateTime |

فهارس: `[sourceId]`, `[status]`.

### 3.16. `AuditLog`

| الحقل | النوع |
| --- | --- |
| `id` | String |
| `actor` | String (افتراضي `admin`) |
| `action` | String |
| `entity` | String |
| `entityId` | String? |
| `details` | String? (JSON) |
| `createdAt` | DateTime |

فهارس: `[entity, entityId]`, `[createdAt]`.

## 4. خريطة العلاقات

```mermaid
erDiagram
  Level ||--o{ Lesson : has
  Subject ||--o{ Lesson : has
  LessonSource ||--o{ Lesson : sources
  CurriculumUnit ||--o{ Lesson : groups
  Lesson ||--o{ LessonPhase : contains
  Level ||--o{ DailyPlan : has
  Subject ||--o{ DailyPlan : has
  Lesson ||--o{ DailyPlan : based_on
  TeacherProfile ||--o{ DailyPlan : owns
  DailyPlan ||--o{ DailyPlanPhase : contains
  DailyPlan ||--o{ PlanRevision : revisions
  LessonSource ||--o{ CurriculumUnit : sources
  LessonSource ||--o{ ImportBatch : imports
  Region ||--o{ Directorate : contains
  Directorate ||--o{ School : contains
```

## 5. الحذف والسلامة المرجعية

| العلاقة | السلوك |
| --- | --- |
| `Lesson` → `Level`/`Subject` | `Restrict`: لا حذف مستوى/مادة فيها دروس |
| `DailyPlan` → `Level`/`Subject` | `Restrict` |
| `DailyPlan` → `Lesson` | `SetNull`: حذف الدرس لا يحذف المذكرة |
| `Lesson` → `Unit`/`Source` | `SetNull` |
| `LessonPhase` → `Lesson` | `Cascade` |
| `DailyPlanPhase` → `DailyPlan` | `Cascade` |
| `PlanRevision` → `DailyPlan` | `Cascade` |
| `Directorate` → `Region` | `Cascade` |
| `School` → `Directorate` | `SetNull` |

هذا التصميم يحفظ المذكرات التاريخية حتى لو تغيّر المنهج أو حُذف مصدر.

## 6. البيانات الحالية (المعاينة المحلية)

| العنصر | العدد |
| --- | ---: |
| المستويات | 6 |
| المواد | 6 |
| المصادر | 10 |
| الوحدات | 21 |
| الدروس | 696 |
| مراحل الدروس | 3480 |
| المذكرات | 3 |
| المراجعات | 3 |
| دفعات الاستيراد | 3 |

كل الدروس بحالة `LEGACY_UNVERIFIED`. 20 تركيبة مستوى/مادة بلا دروس. 129 مجموعة عناوين مكررة. 4 دروس بلا مرجع صفحة. التفاصيل في `docs/reports/DATA_QUALITY_REPORT.md`.

## 7. أوامر العمل

### المعاينة المحلية

```bash
npm run db:sync            # توليد المخططين من القالب
npm run db:generate:local  # عميل SQLite
npm run db:push:local      # إنشاء/تحديث prisma/dev.db
npm run db:seed:local      # استيراد المصادر والدروس
npm run db:studio:local    # Prisma Studio
```

### الإنتاج (بعد الموافقة فقط)

```bash
npm run db:sync
npx prisma generate --schema prisma/schema.prisma
npx prisma migrate deploy --schema prisma/schema.prisma
# أو، عند غياب تاريخ migrations:
npx prisma db push --schema prisma/schema.prisma
```

> المشروع لا يحتوي مجلد `prisma/migrations` حالياً. للإنتاج طويل الأمد يُنصح بإنشاء أول migration ثم استخدام `migrate deploy` حصراً. `db push` مناسب للإعداد الأولي فقط.

### النسخ الاحتياطي

- SQLite: نسخ `prisma/dev.db` بعد إيقاف الخادم.
- PostgreSQL: `pg_dump` يومي مع الاحتفاظ 30 يوماً على الأقل.
- قبل أي استيراد إنتاجي: نسخة كاملة + اختبار استعادة.

## 8. ملاحظات تقنية

1. **`prisma/dev.db` متتبع حالياً في Git** رغم أنه قاعدة محلية. يجب إزالته من الفهرس قبل الدمج النهائي إن أراد المالك ذلك (`git rm --cached prisma/dev.db` مع إبقاء الملف محلياً وإضافته إلى `.gitignore`).
2. **بيانات الإنتاج في `.env`** غير متتبعة، لكن يجب عدم نسخها إلى أي فرع أو لقطة شاشة.
3. **`sourceSnapshot`** نص JSON وليس `Json`، ليعمل على SQLite وPostgreSQL دون اختلاف.
4. **التواريخ** تُخزَّن UTC midnight للمذكرات؛ العرض يستخدم `Intl` بـ`timeZone: 'UTC'` لتفادي انزياح اليوم.
5. **المراجعات** لا تُحذف عند تحديث المذكرة؛ تحفظ تاريخ التغيير.
6. **`TeacherProfile`** قد يبقى بعد حذف كل مذكرات الجهاز؛ لا يضر، ويمكن تنظيفه دورياً.
