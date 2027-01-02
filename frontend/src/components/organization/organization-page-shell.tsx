import type { ReactNode } from "react";
import { OrganizationSidebar } from "./organization-sidebar";

type OrganizationPageShellProps = {
  children: ReactNode;
  isSidebarOpen: boolean;
  onSidebarClose: () => void;
};

export function OrganizationPageShell({
  children,
  isSidebarOpen,
  onSidebarClose,
}: OrganizationPageShellProps) {
  return (
    <div className="min-h-screen bg-[#e5ebdf] text-[#223f30] lg:flex">
      <OrganizationSidebar
        isOpen={isSidebarOpen}
        onClose={onSidebarClose}
      />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
