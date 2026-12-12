import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // تعطيل ملف القفل .next/lock — Vercel يفشل أثناء رفع المخرجات:
    // ENOENT: no such file or directory, lstat '/vercel/build/.next/lock'
    lockDistDir: false,
  },
  // PDFKit reads the Amiri files at runtime through a dynamic path. File
  // tracing cannot see that read, so include the font directory explicitly
  // in the serverless bundle for the PDF route.
  outputFileTracingIncludes: {
    '/api/plans/[id]/pdf': ['./src/assets/fonts/**/*'],
  },
};

export default nextConfig;
