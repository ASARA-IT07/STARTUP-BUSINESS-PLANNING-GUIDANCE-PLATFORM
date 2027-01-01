import type { ReactNode } from "react";
import { OrganizationDataProvider } from "@/components/organization/use-organization-data";

export default function OrganizationLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <OrganizationDataProvider>
      {children}
    </OrganizationDataProvider>
  );
}
