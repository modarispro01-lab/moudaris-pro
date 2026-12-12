import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // تعطيل ملف القفل .next/lock — Vercel يفشل أثناء رفع المخرجات:
    // ENOENT: no such file or directory, lstat '/vercel/build/.next/lock'
    lockDistDir: false,
  },
  // تحويلات دائمة (308) للأداتين المحذوفتين من الموقع
  async redirects() {
    return [
      {
        source: '/tools/daily-lesson-plan',
        destination: '/tools/daily-memo-support',
        permanent: true,
      },
      {
        source: '/tools/explicit-teaching',
        destination: '/tools/daily-memo-explicit',
        permanent: true,
      },
    ];
  },
  // PDFKit reads the Amiri files at runtime through a dynamic path. File
  // tracing cannot see that read, so include the font directory explicitly
  // in the serverless bundle for the PDF route.
  outputFileTracingIncludes: {
    '/api/plans/[id]/pdf': ['./src/assets/fonts/**/*'],
  },
};

export default nextConfig;
