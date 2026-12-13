import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // قرار مرحلي (2026-12-13): قاعدة react-hooks/set-state-in-effect الجديدة
  // تُبلَّغ كتحذير لا خطأ، لأن إصلاحها يمسّ منطق تهيئة التخزين المحلي في
  // useWorkspace/useWeekMemo. تُرفع لخطأ في المرحلة 2 بعد إعادة الهيكلة.
  {
    rules: {
      "react-hooks/set-state-in-effect": "warn",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
