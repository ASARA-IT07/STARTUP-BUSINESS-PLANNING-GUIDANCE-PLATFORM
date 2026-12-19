import type { Metadata } from "next";
import { BRAND_NAME } from "@/config/brand";
import "./globals.css";

export const metadata: Metadata = {
  title: `${BRAND_NAME} Legal`,
  description: "Legal documentation, compliance and legal assistant",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
