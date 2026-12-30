"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import SharedSidebar from "@/components/sidebar/Sidebar";
import { AreaNav } from "@/legal/components/legal/AreaNav";
import { AssistantLauncher } from "@/legal/components/legal/AssistantLauncher";
import { DemoSignIn } from "@/legal/components/legal/DemoSignIn";
import { DevSwitcher } from "@/legal/components/legal/DevSwitcher";
import { RoleGate } from "@/legal/components/legal/RoleGate";
import { TabNav } from "@/legal/components/legal/TabNav";
import { TopNavbar } from "@/legal/components/legal/TopNavbar";
import { ToastProvider } from "@/legal/components/ui/Toast";
import { DEMO_SIGN_IN } from "@/legal/config/features";
import { rolesFor } from "@/legal/config/navigation";
import { AccountGate } from "@/legal/context/AccountGate";
import { AuthProvider } from "@/legal/context/AuthContext";
import { useFollowPreferences } from "@/legal/context/preferences";
import { BusinessProvider, useBusiness } from "@/legal/context/BusinessContext";
import { QueryProvider } from "@/legal/context/QueryProvider";
import { LEGAL_ROOT_ID, PREFERENCES_SCRIPT } from "@/legal/lib/preferences";

function Frame({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const { business } = useBusiness();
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
        className="sr-only focus:not-sr-only focus:absolute focus:z-30 focus:bg-card focus:p-2"
      >
        Skip to content
      </a>
      {/* "contents" keeps the shared sidebar's own layout and lets printing hide it. */}
      <div className="contents print:hidden">
        <SharedSidebar
          businessName={business.name || "No business"}
          mobileOpen={menuOpen}
          onMobileClose={() => setMenuOpen(false)}
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="print:hidden">
          <TopNavbar onMenuClick={() => setMenuOpen(true)} />
        </div>
        {DEMO_SIGN_IN && <DemoSignIn />}
        {process.env.NODE_ENV !== "production" && <DevSwitcher />}
        <AreaNav />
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
  useFollowPreferences();
  return (
    // The Legal look applies inside this element only (see legal/theme.css).
    <div
      id={LEGAL_ROOT_ID}
      data-legal=""
      className="min-h-dvh w-full"
      suppressHydrationWarning
    >
      {/* Sets the theme before the first paint. As plain text in the browser, because
          React warns about scripts it would not run. */}
      <script
        type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: PREFERENCES_SCRIPT }}
      />
      <AccountGate>
        {(email) => (
          // A new key for each account drops everything the last one had loaded.
          <QueryProvider key={email}>
            <ToastProvider>
              <AuthProvider>
                <BusinessProvider>
                  <Frame>{children}</Frame>
                </BusinessProvider>
              </AuthProvider>
            </ToastProvider>
          </QueryProvider>
        )}
      </AccountGate>
    </div>
  );
}
