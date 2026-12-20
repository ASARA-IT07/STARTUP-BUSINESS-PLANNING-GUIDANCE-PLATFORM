"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { AssistantLauncher } from "@/components/legal/AssistantLauncher";
import { DemoSignIn } from "@/components/legal/DemoSignIn";
import { DevSwitcher } from "@/components/legal/DevSwitcher";
import { RoleGate } from "@/components/legal/RoleGate";
import { Sidebar } from "@/components/legal/Sidebar";
import { TabNav } from "@/components/legal/TabNav";
import { TopNavbar } from "@/components/legal/TopNavbar";
import { Drawer } from "@/components/ui/overlays";
import { ToastProvider } from "@/components/ui/Toast";
import { BRAND_NAME } from "@/config/brand";
import { DEMO_SIGN_IN } from "@/config/features";
import { rolesFor } from "@/config/navigation";
import { AuthProvider } from "@/context/AuthContext";
import { useFollowPreferences } from "@/context/preferences";
import { BusinessProvider, useBusiness } from "@/context/BusinessContext";
import { QueryProvider } from "@/context/QueryProvider";

function Frame({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const { business } = useBusiness();
  useFollowPreferences();
  const allowed = rolesFor(pathname);
  // Changing the key discards page state, so one business's data never shows under another.
  const content = (
    <div key={business.businessId} className="space-y-6">
      {children}
    </div>
  );

  return (
    <div className="flex min-h-dvh">
      <a
        href="#legal-main"
        className="sr-only focus:not-sr-only focus:absolute focus:bg-card focus:p-2"
      >
        Skip to content
      </a>
      <aside className="sticky top-0 hidden h-dvh w-[260px] shrink-0 border-r border-edge lg:block print:hidden">
        <Sidebar />
      </aside>
      <Drawer
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        title={`${BRAND_NAME} menu`}
        side="left"
      >
        <Sidebar onNavigate={() => setMenuOpen(false)} />
      </Drawer>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="print:hidden">
          <TopNavbar onMenuClick={() => setMenuOpen(true)} />
        </div>
        {DEMO_SIGN_IN && <DemoSignIn />}
        {process.env.NODE_ENV !== "production" && <DevSwitcher />}
        <TabNav />
        <main
          id="legal-main"
          tabIndex={-1}
          className="flex-1 space-y-6 p-4 sm:p-8"
        >
          {allowed ? <RoleGate allow={allowed}>{content}</RoleGate> : content}
        </main>
        <AssistantLauncher />
      </div>
    </div>
  );
}

export function LegalShell({ children }: { children: React.ReactNode }) {
  return (
    <QueryProvider>
      <ToastProvider>
        <AuthProvider>
          <BusinessProvider>
            <Frame>{children}</Frame>
          </BusinessProvider>
        </AuthProvider>
      </ToastProvider>
    </QueryProvider>
  );
}
