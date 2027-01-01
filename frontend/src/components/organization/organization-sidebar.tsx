"use client";

import Sidebar from "@/components/sidebar/Sidebar";
import { useOrganizationData } from "./use-organization-data";

type OrganizationSidebarProps = {
  isOpen: boolean;
  onClose: () => void;
};

export function OrganizationSidebar({
  isOpen,
  onClose,
}: OrganizationSidebarProps) {
  const { business } = useOrganizationData();
  return (
    <Sidebar
      activeItem="Organization"
      businessName={business?.name || "Your business"}
      mobileOpen={isOpen}
      onMobileClose={onClose}
    />
  );
}
