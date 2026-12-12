import type { Metadata } from "next";
import ToolFrame from "@/components/ToolFrame";

export const metadata: Metadata = {
  title: "المذكرة اليومية — الدعم المكثف 2026/2027",
  description:
    "المذكرة اليومية الاحترافية الخاصة بفترة الدعم المكثف: العربية والفرنسية والرياضيات لجميع المستويات، تعديل مباشر وطباعة A4 جاهزة.",
  keywords: [
    "المذكرة اليومية",
    "الدعم المكثف",
    "مذكرة الدعم المكثف",
    "المذكرة اليومية الاحترافية",
    "اللغة العربية",
    "اللغة الفرنسية",
    "الرياضيات",
    "الابتدائي",
    "المغرب",
    "Modaris Pro",
  ],
  alternates: { canonical: "/tools/daily-memo-support" },
  openGraph: {
    title: "المذكرة اليومية — الدعم المكثف 2026/2027 | Modaris Pro",
    description:
      "المذكرة اليومية الاحترافية الخاصة بفترة الدعم المكثف: تعديل مباشر، حفظ وطباعة A4.",
    url: "https://modarispro.com/tools/daily-memo-support",
    type: "website",
    locale: "ar_MA",
  },
};

export default function DailyMemoSupportPage() {
  return (
    <ToolFrame
      src="/apps/moudhira.html?v=7.3"
      title="المذكرة اليومية — الدعم المكثف"
    />
  );
}
