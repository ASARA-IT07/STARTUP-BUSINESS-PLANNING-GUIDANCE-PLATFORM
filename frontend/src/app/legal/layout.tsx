import type { Metadata } from "next";
import { LegalShell } from "@/legal/components/legal/LegalShell";
import { BRAND_NAME } from "@/legal/config/brand";

export const metadata: Metadata = {
  title: `${BRAND_NAME} Legal`,
  description: "Legal documentation, compliance and legal assistant",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <LegalShell>{children}</LegalShell>;
}
