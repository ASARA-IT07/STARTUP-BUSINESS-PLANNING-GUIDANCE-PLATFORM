import type { Metadata } from "next";

// Metadata carried over from marketing-frontend/src/app/layout.tsx when the
// four frontends were unified into this app.
export const metadata: Metadata = {
  title: "ASARA - Marketing Planning",
  description: "Startup Business Planning & Guidance Platform - Marketing Module",
};

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
