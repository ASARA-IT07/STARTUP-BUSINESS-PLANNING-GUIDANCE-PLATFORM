import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PlaceholderPage } from "@/components/placeholder-page";
import { workspaceNavigationItems } from "@/lib/navigation";

const placeholderSections = workspaceNavigationItems.filter(
  (item) => item.href !== "/legal/overview",
);

export function generateStaticParams() {
  return placeholderSections.map(({ href }) => ({
    workspace: href.slice(1),
  }));
}

type WorkspacePageProps = {
  params: Promise<{ workspace: string }>;
};

export default function WorkspacePage({ params }: WorkspacePageProps) {
  return (
    <Suspense fallback={<p role="status">Loading workspace section…</p>}>
      <WorkspaceSection params={params} />
    </Suspense>
  );
}

async function WorkspaceSection({ params }: WorkspacePageProps) {
  const { workspace } = await params;
  const section = placeholderSections.find(
    (item) => item.href === `/${workspace}`,
  );

  if (!section) {
    notFound();
  }

  const isDashboard = workspace === "dashboard";

  return (
    <PlaceholderPage
      backHref={isDashboard ? "/legal/overview" : "/dashboard"}
      backLabel={isDashboard ? "Open Legal Overview" : "Return to Dashboard"}
      description={section.description}
      eyebrow="ASARA workspace"
      title={section.label}
    />
  );
}
