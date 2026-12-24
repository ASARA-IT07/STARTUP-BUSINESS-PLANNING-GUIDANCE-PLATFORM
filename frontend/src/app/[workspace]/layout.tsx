import { AppLayout } from "@/components/layout/app-layout";
import "../legal/legal.css";

// The legal module's placeholder pages (/tasks, /organization, ...) used to sit inside its root
// layout. They keep the same shell here.
export default function WorkspaceLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <AppLayout>{children}</AppLayout>;
}
