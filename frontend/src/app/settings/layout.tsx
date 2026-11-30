import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Settings · ASARA",
};

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
