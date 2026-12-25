"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import Sidebar from "@/components/sidebar/Sidebar";
import { AssistantLauncher } from "@/components/layout/assistant-launcher";
import { LegalSubNavigation } from "@/components/layout/legal-sub-navigation";
import { TopNavbar } from "@/components/layout/top-navbar";
import { PreviewRoleControl } from "@/components/layout/preview-role-control";
import { getWorkspaceTitle, isLegalPath } from "@/lib/navigation";
import {
  getPreviewRoleSnapshot,
  parsePreviewRole,
  savePreviewRole,
  subscribeToPreviewRole,
} from "@/services/mock/role-service";

export function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pathname = usePathname() ?? "/legal";
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [notice, setNotice] = useState("");
  const [rolePanelPath, setRolePanelPath] = useState<string | null>(null);
  const roleSnapshot = useSyncExternalStore(
    subscribeToPreviewRole,
    getPreviewRoleSnapshot,
    () => null,
  );
  const { role, error: roleError } = parsePreviewRole(roleSnapshot);
  const isLegal = isLegalPath(pathname);
  const isRolePanelOpen = isLegal && rolePanelPath === pathname;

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
          onProfileClick={() => {
            if (isLegal) {
              setRolePanelPath((current) =>
                current === pathname ? null : pathname,
              );
            } else {
              showUnavailableMessage("Profile");
            }
          }}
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
          isRolePanelOpen={isLegal && isRolePanelOpen}
          rolePanel={
            isLegal && isRolePanelOpen ? (
              <div
                className="preview-role-popover"
                id="preview-role-panel"
                role="dialog"
                aria-label="Workspace role selector"
              >
                <PreviewRoleControl
                  error={roleError}
                  onChange={(nextRole) => {
                    try {
                      savePreviewRole(nextRole);
                      setNotice("");
                    } catch (caught) {
                      setNotice(
                        caught instanceof Error
                          ? caught.message
                          : "The selected view could not be changed.",
                      );
                    }
                  }}
                  role={role}
                />
              </div>
            ) : null
          }
        />

        {isLegal && (
          <LegalSubNavigation pathname={pathname} />
        )}

        <main className="main-content" id="legal-main" tabIndex={-1}>
          {children}
        </main>
      </div>

      {isLegal && <AssistantLauncher />}
    </div>
  );
}
