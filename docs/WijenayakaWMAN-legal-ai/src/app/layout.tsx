import type { Metadata } from "next";
import { AppLayout } from "@/components/layout/app-layout";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "ASARA Legal",
    template: "%s | ASARA Legal",
  },
  description: "A clear workspace for business legal and compliance information.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <AppLayout>{children}</AppLayout>
      </body>
    </html>
  );
}
