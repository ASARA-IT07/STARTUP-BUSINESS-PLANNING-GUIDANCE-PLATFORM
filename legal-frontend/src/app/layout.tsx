import type { Metadata } from "next";
import { BRAND_NAME } from "@/config/brand";
import { PREFERENCES_SCRIPT } from "@/lib/preferences";
import "./globals.css";

export const metadata: Metadata = {
  title: `${BRAND_NAME} Legal`,
  description: "Legal documentation, compliance and legal assistant",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  // The script in <head> sets the theme before the first paint.
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREFERENCES_SCRIPT }} />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
