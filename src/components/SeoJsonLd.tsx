import { SITE_URL } from "@/lib/tools-catalog";

/**
 * إخراج JSON-LD آمن: نُهرّب "<" حتى لا يُغلق الوسم عبر عنوان مورد
 * يحتوي `</script>` أو ما شابه.
 */
export function JsonLdScript({ data }: { data: unknown }) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: json }}
    />
  );
}

export interface Crumb {
  name: string;
  url: string;
}

/** BreadcrumbList — يُساعد محركات البحث على فهم موقع الصفحة في الشجرة */
export function BreadcrumbsJsonLd({ items }: { items: Crumb[] }) {
  return (
    <JsonLdScript
      data={{
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: items.map((item, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: item.name,
          item: item.url,
        })),
      }}
    />
  );
}

export interface ResourceSchemaInput {
  title: string;
  description?: string | null;
  slug: string;
  fileType: string;
  isPremium?: boolean;
  levelName?: string | null;
  subjectName?: string | null;
  createdAt?: Date | string | null;
  updatedAt?: Date | string | null;
}

/** LearningResource — وصف المورد التعليمي لمحركات البحث ومحركات الإجابة */
export function LearningResourceJsonLd({
  resource,
}: {
  resource: ResourceSchemaInput;
}) {
  const url = `${SITE_URL}/resources/${resource.slug}`;
  const iso = (value?: Date | string | null) =>
    value ? new Date(value).toISOString() : undefined;

  return (
    <JsonLdScript
      data={{
        "@context": "https://schema.org",
        "@type": "LearningResource",
        "@id": `${url}#resource`,
        url,
        name: resource.title,
        description:
          resource.description?.trim() ||
          `مورد تعليمي للتعليم الابتدائي: ${resource.title}`,
        inLanguage: "ar",
        learningResourceType: resource.fileType,
        educationalLevel: resource.levelName ?? undefined,
        about: resource.subjectName
          ? { "@type": "Thing", name: resource.subjectName }
          : undefined,
        isAccessibleForFree: !resource.isPremium,
        datePublished: iso(resource.createdAt),
        dateModified: iso(resource.updatedAt),
        provider: {
          "@type": "Organization",
          name: "Modaris Pro",
          url: SITE_URL,
        },
        isPartOf: { "@id": `${SITE_URL}/#website` },
      }}
    />
  );
}
