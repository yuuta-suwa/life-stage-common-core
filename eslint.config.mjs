import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", ".local-pg/**",
    // Separate FastAPI/Vanilla JS app (LEI STYLE PAYMENT); not part of this Next.js project.
    "lei-style-payment/**"]),
]);
