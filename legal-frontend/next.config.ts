import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

export default function config(phase: string): NextConfig {
  const development = phase === PHASE_DEVELOPMENT_SERVER;
  return {
    // What the browser is told about every page: no other site may frame it, and
    // it sends no full addresses elsewhere.
    headers: async () => [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Content-Security-Policy",
            value:
              "frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
          },
        ],
      },
    ],
    poweredByHeader: false,
    // The browser tests build into their own folder, so "npm start" never serves
    // a build that obeys test settings.
    distDir:
      process.env.NEXT_PUBLIC_TEST_BUILD === "on" ? ".next-test" : ".next",
    // Next.js edits the config it is given, so the test build gets its own.
    typescript: {
      tsconfigPath:
        process.env.NEXT_PUBLIC_TEST_BUILD === "on"
          ? "tsconfig.e2e.json"
          : "tsconfig.json",
    },
    // Files named page.dev.tsx are test pages: production does not build them, so they are 404.
    pageExtensions: development ? ["dev.tsx", "tsx", "ts"] : ["tsx", "ts"],
    turbopack: {
      // The team repo has its own lockfile one level up, so name this app's folder as the root.
      root: __dirname,
      rules: {
        "*.css": {
          loaders: ["@tailwindcss/turbopack"],
          as: "*.css",
        },
      },
    },
  };
}
