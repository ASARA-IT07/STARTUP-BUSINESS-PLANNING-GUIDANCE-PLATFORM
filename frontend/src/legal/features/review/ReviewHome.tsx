"use client";

import Link from "next/link";
import { DemoRibbon } from "@/legal/components/legal/DemoRibbon";
import { StatCard } from "@/legal/components/ui/Card";
import { PageHeader } from "@/legal/components/ui/layout";
import { ErrorState } from "@/legal/components/ui/states";
import { LINK } from "@/legal/features/curator/parts";
import { useSourceQueue } from "@/legal/features/review/queries";

function Count({
  label,
  value,
  href,
  linkText,
}: {
  label: string;
  value: number | undefined;
  href: string;
  linkText: string;
}) {
  return (
    <div className="space-y-2">
      <StatCard label={label} value={value === undefined ? "–" : `${value}`} />
      <p className="text-sm">
        <Link href={href} className={LINK}>
          {linkText}
        </Link>
      </p>
    </div>
  );
}

export function ReviewHome() {
  const sources = useSourceQueue();
  return (
    <>
      <PageHeader
        title="Review home"
        description="Check what others submitted."
        actions={<DemoRibbon />}
      />
      {sources.error && (
        <ErrorState
          message={sources.error.message}
          onRetry={() => void sources.refetch()}
        />
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Count
          label="Sources awaiting review"
          value={sources.data?.waiting.length}
          href="/legal/review/sources"
          linkText="Review sources"
        />
        <Count
          label="Templates awaiting review"
          value={sources.data?.templates.length}
          href="/legal/review/sources"
          linkText="Review templates"
        />
      </div>
    </>
  );
}
