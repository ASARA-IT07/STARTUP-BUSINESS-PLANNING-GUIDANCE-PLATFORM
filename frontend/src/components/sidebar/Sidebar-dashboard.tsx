// Copy of the shared Sidebar.tsx for the onboarding module's pages (same pattern as Sidebar-prod-servs.tsx).
// Differences from the original: Workspace only lists Dashboard (the other modules belong to
// teammates), the highlighted item is chosen with `active` ("Dashboard" or "Settings"),
// items are links, and the business name comes from the signed-in user. Look and layout are unchanged.
import Link from "next/link";
import { LayoutDashboard, Settings, LogOut } from "lucide-react";

type SidebarProps = {
  businessName?: string;
  active?: "Dashboard" | "Settings";
};

export default function Sidebar({ businessName = "Willow & Co.", active = "Dashboard" }: SidebarProps) {
  const Dashboard = active === "Dashboard" ? ActiveNavItem : NavItem;
  const SettingsItem = active === "Settings" ? ActiveNavItem : NavItem;

  return (
    // sticky + h-screen: the sidebar stays in place while the page scrolls,
    // so Settings and Log out are always visible at the bottom.
    <aside className="sticky top-0 h-screen w-[260px] shrink-0 bg-[#F4F4F2] border-r border-gray-200 flex flex-col shadow-sm">
      {/* Logo */}
      <div className="pt-8 pb-8">
        <h1 className="text-center text-[30px] font-bold text-[#2F6B4F]">
          Nova
        </h1>
      </div>

      {/* Current Business */}
      <div className="px-6">
        <p className="text-[11px] uppercase font-semibold tracking-wide text-gray-500 mb-4">
          Current Business
        </p>

        <div className="bg-[#739472] rounded-xl px-3 py-1.5 shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold text-white">{businessName}</p>

              <p className="text-sm text-green-100">
                Business profile
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-8 my-4 border-t border-gray-200" />

      {/* Workspace */}
      {/* On very short screens only this middle list scrolls; Settings and Log out stay put. */}
      <div className="flex-1 overflow-y-auto px-8">
        <h2 className="text-gray-500 font-bold text-xl mb-2">
          WORKSPACE
        </h2>

        <div className="space-y-1">
          <Dashboard href="/dashboard" icon={<LayoutDashboard size={16} />} label="Dashboard" />
        </div>
      </div>

      <div className="mx-8 mb-10 border-t border-gray-200" />

      {/* Bottom */}
      <div className="px-8 pb-12">
        <div className="space-y-3">
          <SettingsItem href="/settings" icon={<Settings size={18} />} label="Settings" />
          <NavItem href="/logout" icon={<LogOut size={18} />} label="Log out" />
        </div>
      </div>
    </aside>
  );
}

function NavItem({
  href,
  icon,
  label,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <Link href={href} className="flex items-center gap-3 text-[#436E58] py-2">
      {icon}
      <span>{label}</span>
    </Link>
  );
}

function ActiveNavItem({
  href,
  icon,
  label,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <Link
      href={href}
      aria-current="page"
      className="relative flex items-center gap-3 bg-[#739472] text-white py-3 px-4 rounded-xl shadow-lg"
    >
      <div className="absolute left-0 top-2 bottom-2 w-1 bg-[#2F6B4F] rounded-r" />
      <div className="ml-2">{icon}</div>
      <span className="font-medium">{label}</span>
    </Link>
  );
}
