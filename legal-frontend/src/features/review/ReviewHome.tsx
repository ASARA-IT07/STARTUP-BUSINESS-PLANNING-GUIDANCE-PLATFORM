"use client";

import Link from "next/link";
import { DemoRibbon } from "@/components/legal/DemoRibbon";
import { StatCard } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/layout";
import { ErrorState } from "@/components/ui/states";
import { useAuth } from "@/context/AuthContext";
import { useReviewSetting } from "@/context/review-setting";
import { LINK } from "@/features/curator/parts";
import { useEvidenceQueue, useSourceQueue } from "@/features/review/queries";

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
  const { hasAnyRole } = useAuth();
  const { reviewOn } = useReviewSetting();
  const reviewer = hasAnyRole(["REVIEWER"]);
  const compliance = hasAnyRole(["COMPLIANCE_REVIEWER"]);
  const sources = useSourceQueue(reviewer);
  const evidence = useEvidenceQueue(compliance);
  const failed = sources.error ?? evidence.error;
  return (
    <>
      <PageHeader
        title="Review home"
        description="Check what others submitted."
        actions={<DemoRibbon />}
      />
      {failed && (
        <ErrorState
          message={failed.message}
          onRetry={() => {
            if (reviewer) void sources.refetch();
            if (compliance) void evidence.refetch();
          }}
        />
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        {reviewer && (
          <>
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
          </>
        )}
        {compliance && (
          <Count
            label={
              reviewOn
                ? "Evidence awaiting review"
                : "Evidence review is switched off"
            }
            value={reviewOn ? evidence.data?.length : 0}
            href="/legal/review/evidence"
            linkText="Review evidence"
          />
        )}
      </div>
    </>
  );
}
