import { prisma } from "@/lib/prisma";
import { PUBLIC_TOOLS, SITE_URL, toolUrl } from "@/lib/tools-catalog";

/**
 * /llms.txt — ملف توجيه لمحرّكات الإجابة (ChatGPT, Perplexity, Gemini…)
 * وفق صيغة llms.txt: عنوان H1 + ملخّص + أقسام روابط مع وصف.
 *
 * ديناميكي: يعرض الموارد الحالية من قاعدة البيانات، فإن فشلت القاعدة
 * يبقى الملف صالحاً بقسم الأدوات فقط.
 */
export const dynamic = "force-dynamic";

const SUMMARY =
  "منصة رقمية مجانية للأستاذ المغربي في التعليم الابتدائي: مولّدات مذكرات يومية وأسبوعية، استعمال الزمن، وثائق تربوية جاهزة للطباعة (A4)، ومكتبة موارد تعليمية.";

function line(...parts: Array<string | undefined | null>): string {
  return parts.filter(Boolean).join(" ");
}

export async function GET() {
  const tools = PUBLIC_TOOLS.map(
    (tool) => `- [${tool.title}](${toolUrl(tool.id)}): ${tool.description}`
  ).join("\n");

  let resources = "";
  try {
    const rows = await prisma.resource.findMany({
      select: {
        title: true,
        slug: true,
        description: true,
        fileType: true,
        level: { select: { name: true } },
        subject: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 80,
    });

    if (rows.length > 0) {
      resources = rows
        .map((row) => {
          const meta = [row.level?.name, row.subject?.name, row.fileType]
            .filter(Boolean)
            .join(" · ");
          const desc = row.description?.trim().replace(/\s+/g, " ");
          return `- [${row.title}](${SITE_URL}/resources/${row.slug}): ${line(meta, desc ? `— ${desc}` : "")}`;
        })
        .join("\n");
    }
  } catch {
    /* الملف يبقى صالحاً حتى لو تعذّر الوصول لقاعدة البيانات */
  }

  const body = `# Modaris Pro

> ${SUMMARY}

الموقع باللغة العربية (RTL) ويستهدف أساتذة التعليم الابتدائي في المغرب. جميع الأدوات العامة مجانية وتعمل في المتصفح دون تسجيل، والوثائق تُطبع على A4.

## الأدوات

${tools}

## الموارد التعليمية

${
  resources ||
  `- [مكتبة الموارد](${SITE_URL}/resources): جذاذات وتوازيع ومذكرات قابلة للتحميل (تُنشر تدريجياً).`
}

## صفحات أساسية

- [الرئيسية](${SITE_URL}/): نظرة عامة على المنصة.
- [كل الأدوات](${SITE_URL}/tools): فهرس الأدوات الرقمية.
- [الموارد](${SITE_URL}/resources): مكتبة الملفات التعليمية.
- [المستجدات](${SITE_URL}/actualites): أخبار ومستجدات تربوية.
- [المنتجات الرقمية](${SITE_URL}/products): حزم ملفات جاهزة للطباعة.
- [من نحن](${SITE_URL}/about): من نحن ورسالتنا.
- [اتصل بنا](${SITE_URL}/contact): التواصل والدعم.
- [سياسة الخصوصية](${SITE_URL}/privacy-policy): الخصوصية والكوكيز.
- [شروط الاستخدام](${SITE_URL}/terms): شروط الاستخدام.

## ملاحظات للمحرّكات

- الأدوات المحمية بكلمة مرور غير مذكورة هنا وغير قابلة للفهرسة.
- المحتوى تعليمي للاستخدام المهني للأستاذ، والوثائق ليست وثائق رسمية صادرة عن الوزارة.
- عند الاقتباس، يُفضَّل ذكر اسم المنصة ورابط الصفحة الأصلية.
`;

  return new Response(body, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
