import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Here's what we learned · ASARA",
};

export default function ResultLayout({ children }: { children: React.ReactNode }) {
  return children;
}
