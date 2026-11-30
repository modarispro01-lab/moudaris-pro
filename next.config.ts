import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PDFKit reads the Amiri files at runtime through a dynamic path. File
  // tracing cannot see that read, so include the font directory explicitly
  // in the serverless bundle for the PDF route.
  outputFileTracingIncludes: {
    '/api/plans/[id]/pdf': ['./src/assets/fonts/**/*'],
  },
};

export default nextConfig;
