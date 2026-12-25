"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Sidebar from "@/components/sidebar/Sidebar";
import { TopNavbar } from "@/components/layout/top-navbar";
import { getWorkspaceTitle } from "@/lib/navigation";

export function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pathname = usePathname() ?? "/dashboard";
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsSidebarOpen(false);
      }
    }

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, []);

  function showUnavailableMessage(feature: string) {
    const messages: Record<string, string> = {
      Notifications: "Notifications are not available yet.",
      Profile: "Profile settings are not available yet.",
      Search: "Search is not available yet.",
    };
    setNotice(messages[feature] ?? `${feature} is not available yet.`);
  }

  return (
    <div className="app-shell">
      {/* The shared sidebar of the unified frontend (legal's own AppSidebar is in archive/sidebars/). */}
      <Sidebar
        mobileOpen={isSidebarOpen}
        onMobileClose={() => setIsSidebarOpen(false)}
      />

      <div className="app-main">
        <TopNavbar
          isMenuOpen={isSidebarOpen}
          notice={notice}
          onMenuClick={() => setIsSidebarOpen((open) => !open)}
          onNotificationsClick={() => showUnavailableMessage("Notifications")}
          onProfileClick={() => showUnavailableMessage("Profile")}
          onSearch={(query) => {
            if (query) {
              showUnavailableMessage("Search");
            }
          }}
          onSearchValueChange={(value) => {
            setSearchValue(value);
            setNotice("");
          }}
          searchPlaceholder="Search the workspace"
          searchValue={searchValue}
          title={getWorkspaceTitle(pathname)}
        />

        <main className="main-content" id="legal-main" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
