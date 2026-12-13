import Link from 'next/link';
import { Calendar, CalendarClock, Sparkles, ArrowRight, Layers, FolderTree, IdCard, Table2, NotebookPen, Award, Tags, ScrollText, Network, BookOpenCheck, LifeBuoy } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { TOOLS, PUBLIC_TOOLS, SITE_URL, toolUrl } from '@/lib/tools-catalog';
import { JsonLdScript } from '@/components/SeoJsonLd';
import type { Metadata } from "next";

// ===== Meta Tags للـ SEO =====
export const metadata: Metadata = {
  title: "أدوات الأستاذ الرقمية",
  description:
    "أدوات ذكية ومجانية للأستاذ المغربي: مولد المذكرة اليومية، مولّد استعمال الزمن، واجهات وأغلفة الملفات، الملف التراكمي، البطاقة الشخصية للأستاذ، وشبكات التنقيط.",
  keywords: [
    "أدوات الأستاذ",
    "مولد المذكرة اليومية",
    "استعمال الزمن",
    "شواهد التقدير",
    "أدوات تعليمية",
    "المغرب",
  ],
};

// ===== قائمة الأدوات =====
/* نوع بطاقة الأداة: isPrivate كتخلي البطاقة تعرض شارة «خاص» */
type ToolCard = {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  color: string;
  status: string;
  isPrivate?: boolean;
};

/* الأيقونات والألوان: تفاصيل عرض محلية — البيانات في src/lib/tools-catalog.ts */
const TOOL_VISUALS: Record<string, { icon: LucideIcon; color: string }> = {
  'daily-memo-support': { icon: LifeBuoy, color: 'bg-accent' },
  'daily-memo-explicit': { icon: BookOpenCheck, color: 'bg-accent' },
  'mind-map': { icon: Network, color: 'bg-secondary' },
  'emploi-du-temps': { icon: Calendar, color: 'bg-secondary' },
  'timetable-generator': { icon: CalendarClock, color: 'bg-primary' },
  'week-memo': { icon: CalendarClock, color: 'bg-primary' },
  'cover-generator': { icon: Layers, color: 'bg-accent' },
  'cumulative-dossier': { icon: FolderTree, color: 'bg-primary' },
  'teacher-card': { icon: IdCard, color: 'bg-secondary' },
  'grading-grid': { icon: Table2, color: 'bg-accent' },
  'notes-generator': { icon: NotebookPen, color: 'bg-secondary' },
  'certificates': { icon: Award, color: 'bg-accent' },
  'name-tags': { icon: Tags, color: 'bg-primary' },
  'classroom-rules': { icon: ScrollText, color: 'bg-secondary' },
  'ai-generator': { icon: Sparkles, color: 'bg-purple-600' },
};

const tools: ToolCard[] = TOOLS.map((tool) => ({
  ...tool,
  ...(TOOL_VISUALS[tool.id] ?? { icon: Sparkles, color: 'bg-primary' }),
}));

// ===== المكون الرئيسي للصفحة =====
export default function ToolsPage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Schema أدوات الموقع (المتصفح والزواحف) */}
      <JsonLdScript
        data={{
          "@context": "https://schema.org",
          "@graph": PUBLIC_TOOLS.map((tool) => ({
            "@type": "WebApplication",
            "@id": `${toolUrl(tool.id)}#app`,
            name: tool.title,
            url: toolUrl(tool.id),
            description: tool.description,
            applicationCategory: "EducationalApplication",
            operatingSystem: "Any",
            browserRequirements: "Requires JavaScript",
            inLanguage: "ar",
            isPartOf: { "@id": `${SITE_URL}/#website` },
            offers: { "@type": "Offer", price: "0", priceCurrency: "MAD" },
            audience: { "@type": "EducationalAudience", educationalRole: "teacher" },
          })),
        }}
      />
      {/* ===== الهيدر ===== */}
      <section className="bg-primary py-12">
        <div className="mx-auto max-w-7xl px-4 text-center">
          <h1 className="text-3xl md:text-4xl font-extrabold text-white mb-3">
            أدوات الأستاذ الرقمية
          </h1>
          <p className="text-white/80 text-base">
            أدوات ذكية ومجانية لتوفير وقتك وتنظيم عملك اليومي
          </p>
        </div>
      </section>

      {/* ===== شريط التخصيص ===== */}
      <div className="mx-auto max-w-7xl px-4 -mt-6">
        <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-center">
            <div className="font-extrabold text-text">
              🎨 خصّص وثائقك كما تشاء
            </div>
            <div className="text-sm text-muted">
              <span className="font-bold text-text">19 لوحة ألوان</span> — منها هادئة وأنثوية وداكنة
            </div>
            <div className="text-sm text-muted">
              <span className="font-bold text-text">8 أنماط ورق</span> — مسطّرة، مربّعات، إطار، زخرفة…
            </div>
            <div className="text-sm text-muted">
              <span className="font-bold text-text">13 خطاً عربياً</span> — نسخي، كوفي، عصري، مرح
            </div>
            <div className="text-sm text-muted">
              <span className="font-bold text-text">🇫🇷 بالعربية أو الفرنسية</span> — واجهة ووثيقة
            </div>
          </div>
          <p className="mt-3 text-center text-xs text-muted">
            تظهر لوحة «التصميم واللغة» أعلى لوحة التحكم في كل أداة، وتُحفظ اختياراتك تلقائياً لتعمل في كل الأدوات.
          </p>
        </div>
      </div>

      {/* ===== شبكة الأدوات ===== */}
      <div className="mx-auto max-w-7xl px-4 py-10">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((tool) => (
            <div
              key={tool.id}
              className={`relative rounded-2xl border border-border bg-surface p-6 transition-all hover:-translate-y-1 hover:shadow-lg ${
                tool.status === 'قريباً' ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer group'
              }`}
            >
              {tool.status === 'متاح الآن' ? (
                <Link href={`/tools/${tool.id}`} className="absolute inset-0 z-10" />
              ) : null}

              {tool.isPrivate && (
                <span className="absolute top-4 left-4 text-xs font-bold px-2 py-1 rounded-full bg-purple-100 text-purple-700">
                  🔒 خاص
                </span>
              )}

              <div className={`w-12 h-12 rounded-xl ${tool.color} text-white flex items-center justify-center mb-4`}>
                <tool.icon className="w-6 h-6" />
              </div>
              
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-lg font-extrabold text-text">{tool.title}</h3>
                <span className={`text-xs font-bold px-2 py-1 rounded-full ${
                  tool.status === 'متاح الآن' 
                    ? 'bg-green-100 text-green-700' 
                    : 'bg-gray-100 text-gray-500'
                }`}>
                  {tool.status}
                </span>
              </div>
              
              <p className="text-sm text-muted mb-4">{tool.description}</p>
              
              {tool.status === 'متاح الآن' && (
                <div className="flex items-center gap-1 text-sm font-bold text-primary group-hover:gap-2 transition-all">
                  استخدم الأداة <ArrowRight className="w-4 h-4 rotate-180" />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}