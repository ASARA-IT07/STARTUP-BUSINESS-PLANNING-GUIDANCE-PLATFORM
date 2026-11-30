import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dashboard · ASARA",
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
