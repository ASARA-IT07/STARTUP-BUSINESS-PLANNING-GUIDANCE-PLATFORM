import type { Metadata } from "next";
import { AppLayout } from "@/components/layout/app-layout";
import "./legal.css";

// Was the legal module's root layout (now in archive/legal/root-layout.tsx). In the unified
// frontend it only wraps the /legal pages, so its shell and styles don't affect other modules.
export const metadata: Metadata = {
  title: {
    default: "ASARA Legal",
    template: "%s | ASARA Legal",
  },
  description: "A clear workspace for business legal and compliance information.",
};

export default function LegalLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <AppLayout>{children}</AppLayout>;
}
