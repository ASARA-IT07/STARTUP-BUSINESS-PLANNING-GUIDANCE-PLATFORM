"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import {
  ArrowUpRight,
  BookOpenCheck,
  CalendarClock,
  CheckSquare2,
  CircleHelp,
  FileText,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import { ContentCard } from "@/components/content-card";
import { PageTitle } from "@/components/page-title";
import {
  getBusinessProfileSnapshot,
  parseBusinessProfileSnapshot,
  subscribeToBusinessProfile,
} from "@/services/mock/profile-service";
import {
  filterDocumentsForPreviewUser,
  getDocumentsSnapshot,
  parseDocumentsSnapshot,
  subscribeToDocuments,
} from "@/services/mock/document-service";
import {
  getPreviewRoleSnapshot,
  parsePreviewRole,
  subscribeToPreviewRole,
} from "@/services/mock/role-service";
import {
  getDeadlineSnapshot,
  parseDeadlineSnapshot,
  subscribeToDeadlines,
} from "@/services/mock/deadline-service";
import {
  buildActionPlan,
} from "@/services/mock/action-plan-service";
import { getChecklistRequirements } from "@/services/mock/requirement-service";
import { getProfileCompletion } from "@/services/validation/business-profile";
import { getPreviewUser } from "@/types/auth";
import type { ActionPlanItem } from "@/types/action-plan";
import type { DocumentRecord } from "@/types/documents";
import type { DeadlineRecord } from "@/types/deadlines";
import type { ChecklistRequirement } from "@/types/requirements";

export function OverviewDashboard() {
  const profileSnapshot = useSyncExternalStore(
    subscribeToBusinessProfile,
    getBusinessProfileSnapshot,
    () => null,
  );
  const documentsSnapshot = useSyncExternalStore(
    subscribeToDocuments,
    getDocumentsSnapshot,
    () => null,
  );
  const deadlinesSnapshot = useSyncExternalStore(
    subscribeToDeadlines,
    getDeadlineSnapshot,
    () => null,
  );
  const roleSnapshot = useSyncExternalStore(
    subscribeToPreviewRole,
    getPreviewRoleSnapshot,
    () => null,
  );
  const roleState = parsePreviewRole(roleSnapshot);
  const profileState = parseBusinessProfileSnapshot(profileSnapshot);
  const documentsState = parseDocumentsSnapshot(documentsSnapshot);
  const deadlinesState = parseDeadlineSnapshot(deadlinesSnapshot);
  const user = getPreviewUser(roleState.role);
  const allDocuments = documentsState.documents;
  const documents = filterDocumentsForPreviewUser(
    allDocuments,
    user,
  );
  const publishedSources = allDocuments
    .filter(
      (document) =>
        document.purpose === "OFFICIAL_LEGAL_SOURCE" &&
        document.status === "PUBLISHED",
    )
    .sort((left, right) => (right.reviewedAt ?? "").localeCompare(left.reviewedAt ?? ""));
  const pendingOwnerReviews = documents.filter(
    (document) =>
      document.purpose === "OWNER_EVIDENCE" &&
      document.status === "PENDING_APPROVAL",
  ).length;

  let requirements: ChecklistRequirement[] = [];
  let actions: ActionPlanItem[] = [];
  let error =
    roleState.error ||
    profileState.error ||
    documentsState.error ||
    deadlinesState.error;

  if (
    roleState.role === "BUSINESS_OWNER" &&
    profileSnapshot &&
    !error
  ) {
    try {
      requirements = getChecklistRequirements(profileState.profile, documents);
      actions = buildActionPlan(
        profileState.profile,
        requirements,
      );
    } catch (caught) {
      error =
        caught instanceof Error
          ? caught.message
          : "Saved overview data could not be read.";
    }
  }

  const pageTitle =
    roleState.role === "BUSINESS_OWNER"
      ? "Legal overview"
      : roleState.role === "CONTENT_CURATOR"
        ? "Source curation"
        : "Review overview";

  return (
    <>
      <PageTitle
        eyebrow="ASARA Legal"
        title={pageTitle}
        description="Your business profile, preparation plan, dates, and records in one place."
      />
      {error ? (
        <section className="content-card checklist-empty" role="alert">
          <CircleHelp aria-hidden="true" size={25} />
          <h3>Saved information needs attention</h3>
          <p>{error}</p>
          <p>Your saved information has not been changed.</p>
        </section>
      ) : roleState.role === "BUSINESS_OWNER" ? (
        <OwnerOverview
          actions={actions}
          deadlines={deadlinesState.deadlines}
          pendingOwnerReviews={pendingOwnerReviews}
          publishedSources={publishedSources}
          hasProfile={profileSnapshot !== null}
          profileCompletion={getProfileCompletion(profileState.profile)}
          requirements={requirements}
        />
      ) : (
        <StaffOverview documents={documents} role={roleState.role} />
      )}
    </>
  );
}

function OwnerOverview({
  hasProfile,
  profileCompletion,
  requirements,
  actions,
  deadlines,
  pendingOwnerReviews,
  publishedSources,
}: {
  hasProfile: boolean;
  profileCompletion: number;
  requirements: ChecklistRequirement[];
  actions: ActionPlanItem[];
  deadlines: DeadlineRecord[];
  pendingOwnerReviews: number;
  publishedSources: DocumentRecord[];
}) {
  const completed = requirements.filter(
    (requirement) => requirement.status === "COMPLETED",
  ).length;
  const upcoming = deadlines
    .filter(
      (deadline): deadline is DeadlineRecord & { date: string } =>
        deadline.date !== null && deadline.status === "UPCOMING",
    )
    .sort((left, right) => left.date.localeCompare(right.date))[0];
  const outstanding = requirements.filter(
    (requirement) =>
      requirement.status !== "COMPLETED" &&
      requirement.status !== "NOT_APPLICABLE",
  ).length;
  const completedActions = actions.filter(
    (action) => action.status === "DONE",
  ).length;
  const overdue = deadlines.filter(
    (deadline) => deadline.status === "OVERDUE",
  ).length;

  return (
    <div className="overview-grid">
      <ContentCard
        className="overview-card"
        icon={ShieldCheck}
        title="Business Profile"
      >
        <div className="empty-state">
          <p className="empty-state-title">
            {hasProfile
              ? `${profileCompletion}% of required profile details filled`
              : "No Business Profile saved"}
          </p>
          <p className="empty-state-copy">
            Profile completeness reflects the business details you have entered.
          </p>
          <Link className="text-link" href="/legal/business-profile">
            Review Business Profile
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </ContentCard>

      <ContentCard className="overview-card" icon={FileText} title="Checklist">
        <div className="empty-state">
          <p className="empty-state-title">
            {requirements.length > 0
              ? `${completed} completed · ${outstanding} outstanding`
              : "Save your Business Profile to start"}
          </p>
          <p className="empty-state-copy">
            Track progress, including clearly labeled sample items.
          </p>
          <Link className="text-link" href="/legal/checklist">
            Open Checklist
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </ContentCard>

      <ContentCard
        className="overview-card"
        icon={CheckSquare2}
        title="Action Plan"
      >
        <div className="empty-state">
          <p className="empty-state-title">
            {actions.length > 0
              ? `${completedActions} of ${actions.length} preparation items marked done`
              : "No preparation steps yet"}
          </p>
          <p className="empty-state-copy">
            Track preparation steps separately from checklist review.
          </p>
          <Link className="text-link" href="/legal/action-plan">
            View Action Plan
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </ContentCard>

      <ContentCard
        className="overview-card"
        icon={CalendarClock}
        title="Recorded deadlines"
      >
        <div className="empty-state">
          <p className="empty-state-title">
            {upcoming
              ? `${formatDate(upcoming.date)} · ${upcoming.isDemonstration ? "Sample target · not statutory" : upcoming.title}`
              : deadlines.length > 0
                ? `${overdue} overdue · no upcoming dates`
                : "No dates recorded"}
          </p>
          <p className="empty-state-copy">
            {deadlines.length > 0
              ? `${overdue} overdue · ${deadlines.filter((deadline) => deadline.status === "UPCOMING").length} upcoming`
              : "Add source-verified deadlines or internal targets."}
          </p>
          <Link className="text-link" href="/legal/deadlines">
            View Deadlines
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </ContentCard>

      <ContentCard
        className="overview-card"
        icon={FileText}
        title="Evidence review"
      >
        <div className="empty-state">
          <p className="empty-state-title">
            {pendingOwnerReviews} item{pendingOwnerReviews === 1 ? "" : "s"} in
            review
          </p>
          <p className="empty-state-copy">
            Track submitted evidence and its review status.
          </p>
          <Link className="text-link" href="/legal/documents">
            View Documents
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </ContentCard>

      <ContentCard
        className="overview-card"
        icon={BookOpenCheck}
        title="Recent published sources"
      >
        <div className="empty-state">
          {publishedSources.length > 0 ? (
            <div className="overview-recent-sources">
              {publishedSources.slice(0, 3).map((source) => (
                <Link
                  className="overview-source-link"
                  href={`/legal/knowledge-base?source=${encodeURIComponent(source.id)}`}
                  key={source.id}
                >
                  <strong>{source.title}</strong>
                  <span>{source.issuingAuthority || "Authority not recorded"}</span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="empty-state-title">No published source records</p>
          )}
          <p className="empty-state-copy">
            Confirm source details with the issuing authority.
          </p>
          <Link className="text-link" href="/legal/knowledge-base">
            Open Knowledge Base
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </ContentCard>

    </div>
  );
}

function StaffOverview({
  documents,
  role,
}: {
  documents: DocumentRecord[];
  role: "CONTENT_CURATOR" | "ADMINISTRATOR";
}) {
  const pending = documents.filter(
    (document) => document.status === "PENDING_APPROVAL",
  ).length;
  const published = documents.filter(
    (document) => document.status === "PUBLISHED",
  ).length;
  const archived = documents.filter(
    (document) => document.status === "ARCHIVED",
  ).length;
  const recentSources = documents
    .filter(
      (document) =>
        document.purpose === "OFFICIAL_LEGAL_SOURCE" &&
        document.status === "PUBLISHED",
    )
    .sort((left, right) => (right.reviewedAt ?? "").localeCompare(left.reviewedAt ?? ""))
    .slice(0, 3);
  const isAdministrator = role === "ADMINISTRATOR";

  return (
    <div className="overview-grid">
      <ContentCard
        className="overview-card"
        icon={isAdministrator ? UsersRound : BookOpenCheck}
        title={isAdministrator ? "Review queue" : "Source drafts"}
      >
        <div className="empty-state">
          <p className="empty-state-title">
            {pending} {pending === 1 ? "record" : "records"} awaiting review
          </p>
          <p className="empty-state-copy">
            Records currently visible in this workspace view.
          </p>
          <Link className="text-link" href="/legal/documents">
            Open Documents
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </ContentCard>
      <ContentCard className="overview-card" icon={FileText} title="Source lifecycle">
        <div className="empty-state">
          <p className="empty-state-title">
            {published} published · {archived} archived
          </p>
          <p className="empty-state-copy">
            Publication does not verify source authenticity or current legal effect.
          </p>
          {recentSources.map((source) => (
            <Link
              className="overview-source-link"
              href={`/legal/knowledge-base?source=${encodeURIComponent(source.id)}`}
              key={source.id}
            >
              <strong>{source.title}</strong>
              <span>{source.issuingAuthority || "Authority not recorded"}</span>
            </Link>
          ))}
          <Link className="text-link" href="/legal/knowledge-base">
            Review published records
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </ContentCard>
      <ContentCard
        className="overview-card"
        icon={BookOpenCheck}
        title="Published sources"
      >
        <div className="empty-state">
          <p className="empty-state-title">
            {published} published {published === 1 ? "source" : "sources"}
          </p>
          <p className="empty-state-copy">
            View active source records in the Knowledge Base.
          </p>
          <Link className="text-link" href="/legal/knowledge-base">
            Open Knowledge Base
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </ContentCard>
    </div>
  );
}

function formatDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString();
}
