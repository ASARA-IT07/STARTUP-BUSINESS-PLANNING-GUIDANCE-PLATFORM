import type { NextConfig } from "next";

// The Legal browser tests build with test settings, into their own folder, so
// "npm start" never serves that build.
const legalTestBuild = process.env.NEXT_PUBLIC_LEGAL_TEST_BUILD === "on";

const nextConfig: NextConfig = {
  /* config options here */
  ...(legalTestBuild && {
    distDir: ".next-legal-test",
    typescript: { tsconfigPath: "tsconfig.legal-test.json" },
  }),
  // Legal pages only: no other site may frame them, and they send no full addresses elsewhere.
  headers: async () => [
    {
      source: "/legal/:path*",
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
          value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
        },
      ],
    },
  ],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
