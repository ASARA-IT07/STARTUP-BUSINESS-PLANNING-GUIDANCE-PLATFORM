import { LegalShell } from "@/components/legal/LegalShell";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <LegalShell>{children}</LegalShell>;
}
