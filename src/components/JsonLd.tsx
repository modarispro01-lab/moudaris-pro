import { SITE_URL } from "@/lib/tools-catalog";

/**
 * Schema الأساسي للموقع (يُحمَّل في كل الصفحات):
 * Organization + WebSite فقط — خفيف وصحيح دلالياً.
 * أدوات الموقع تُوصف في صفحة /tools نفسها (WebApplication لكل أداة عامة).
 */
export default function JsonLd() {
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#org`,
        name: "Modaris Pro",
        url: SITE_URL,
        email: "contact@modarispro.com",
        areaServed: "MA",
        knowsLanguage: ["ar", "fr"],
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: SITE_URL,
        name: "Modaris Pro",
        inLanguage: "ar",
        publisher: { "@id": `${SITE_URL}/#org` },
      },
    ],
  };

  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: json }}
    />
  );
}
