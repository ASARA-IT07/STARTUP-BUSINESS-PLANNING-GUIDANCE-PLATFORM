"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowUpRight,
  FileText,
  Search,
  ShieldAlert,
  Upload,
} from "lucide-react";
import {
  getBusinessProfileSnapshot,
  parseBusinessProfileSnapshot,
  subscribeToBusinessProfile,
} from "@/services/mock/profile-service";
import { getChecklistRequirements } from "@/services/mock/requirement-service";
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
import { getPreviewUser } from "@/types/auth";
import type { ChecklistRequirement, RequirementStatus } from "@/types/requirements";

const statusLabels: Record<RequirementStatus, string> = {
  NOT_STARTED: "Not started",
  IN_PROGRESS: "In progress",
  EVIDENCE_SUBMITTED: "Evidence submitted",
  UNDER_REVIEW: "Under review",
  COMPLETED: "Completed",
  REJECTED: "Needs attention",
  NOT_APPLICABLE: "Not applicable",
};

const statusOptions: Array<{ value: RequirementStatus | "ALL"; label: string }> = [
  { value: "ALL", label: "All statuses" },
  { value: "NOT_STARTED", label: "Not started" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "EVIDENCE_SUBMITTED", label: "Evidence submitted" },
  { value: "UNDER_REVIEW", label: "Under review" },
  { value: "COMPLETED", label: "Completed" },
  { value: "REJECTED", label: "Needs attention" },
  { value: "NOT_APPLICABLE", label: "Not applicable" },
];

export function ChecklistBrowser() {
  const searchParams = useSearchParams();
  const profileSnapshot = useSyncExternalStore(
    subscribeToBusinessProfile,
    getBusinessProfileSnapshot,
    () => null,
  );
  const { profile, error } = parseBusinessProfileSnapshot(profileSnapshot);
  const documentSnapshot = useSyncExternalStore(
    subscribeToDocuments,
    getDocumentsSnapshot,
    () => null,
  );
  const roleSnapshot = useSyncExternalStore(
    subscribeToPreviewRole,
    getPreviewRoleSnapshot,
    () => null,
  );
  const roleState = parsePreviewRole(roleSnapshot);
  const { documents, error: documentError } =
    parseDocumentsSnapshot(documentSnapshot);
  let requirements: ChecklistRequirement[] = [];
  const ownerDocuments =
    roleState.role === "BUSINESS_OWNER"
      ? filterDocumentsForPreviewUser(
          documents,
          getPreviewUser(roleState.role),
        )
      : [];
  let loadError = error || documentError || roleState.error;

  if (profileSnapshot && !loadError) {
    try {
      requirements = getChecklistRequirements(profile, ownerDocuments);
    } catch (caught) {
      loadError =
        caught instanceof Error
          ? caught.message
          : "Saved checklist data could not be read.";
    }
  }

  return (
    <ChecklistContent
      hasSavedProfile={profileSnapshot !== null}
      loadError={loadError}
      profileHasBusinessType={Boolean(profile.businessType)}
      requirements={requirements}
      requestedId={searchParams.get("requirement")}
    />
  );
}

type ChecklistContentProps = {
  hasSavedProfile: boolean;
  loadError: string;
  profileHasBusinessType: boolean;
  requirements: ChecklistRequirement[];
  requestedId: string | null;
};

function ChecklistContent({
  hasSavedProfile,
  loadError,
  profileHasBusinessType,
  requirements,
  requestedId,
}: ChecklistContentProps) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<RequirementStatus | "ALL">("ALL");

  const filteredRequirements = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return requirements.filter((requirement) => {
      const matchesStatus = status === "ALL" || requirement.status === status;
      const searchableText = [
        requirement.definition.title,
        requirement.definition.category,
        requirement.definition.simpleExplanation,
      ]
        .join(" ")
        .toLocaleLowerCase();
      return matchesStatus && searchableText.includes(normalizedQuery);
    });
  }, [query, requirements, status]);

  const selectedRequirement =
    filteredRequirements.find(
      (item) => item.definition.id === requestedId,
    ) ??
    filteredRequirements[0] ??
    null;

  if (loadError) {
    return (
      <section className="content-card checklist-empty" role="alert">
        <ShieldAlert aria-hidden="true" size={25} />
        <h3>Saved information needs attention</h3>
        <p>{loadError}</p>
        <p>Your saved information has not been changed.</p>
      </section>
    );
  }

  if (!hasSavedProfile || !profileHasBusinessType) {
    return (
      <EmptyChecklist
        description="Add a business structure to build your checklist."
        linkHref="/legal/business-profile"
        linkLabel="Complete Business Profile"
        title="Business details needed"
      />
    );
  }

  if (requirements.length === 0) {
    return (
      <EmptyChecklist
        description="Save your Business Profile to view checklist items."
        linkHref="/legal/business-profile"
        linkLabel="Review Business Profile"
        title="Save your Business Profile"
      />
    );
  }

  return (
    <div className="checklist-workspace">
      <div className="checklist-layout">
      <section className="content-card checklist-browser-panel">
        <div className="checklist-controls">
          <label className="checklist-search">
            <Search aria-hidden="true" size={16} />
            <span className="visually-hidden">Search checklist</span>
            <input
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search requirements"
              type="search"
              value={query}
            />
          </label>
          <label className="checklist-status-filter">
            <span className="visually-hidden">Filter by status</span>
            <select
              onChange={(event) =>
                setStatus(
                  statusOptions.find(
                    (option) => option.value === event.target.value,
                  )?.value ?? "ALL",
                )
              }
              value={status}
            >
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <p className="checklist-result-count" aria-live="polite">
          {filteredRequirements.length}{" "}
          {filteredRequirements.length === 1 ? "checklist item" : "checklist items"}
        </p>

        <div className="checklist-items">
          {filteredRequirements.map((requirement) => (
            <Link
              aria-current={
                selectedRequirement?.definition.id === requirement.definition.id
                  ? "page"
                  : undefined
              }
              className="checklist-item"
              href={`/legal/checklist?requirement=${encodeURIComponent(requirement.definition.id)}`}
              key={requirement.definition.id}
            >
              <span className="checklist-item-copy">
                <strong>{requirement.definition.title}</strong>
                <span>
                  {requirement.definition.isDemonstration
                    ? "Sample workflow"
                    : requirement.definition.category}
                </span>
              </span>
              <span className={`status-chip status-${requirement.status.toLowerCase()}`}>
                {statusLabels[requirement.status]}
              </span>
            </Link>
          ))}
          {filteredRequirements.length === 0 && (
            <p className="checklist-no-results">
              No requirements match these filters.
            </p>
          )}
        </div>
      </section>

      {selectedRequirement ? (
        <RequirementDetails requirement={selectedRequirement} />
      ) : (
        <section className="content-card checklist-detail-empty">
          <p>Select a requirement to view its details.</p>
        </section>
      )}
      </div>
    </div>
  );
}

function RequirementDetails({
  requirement,
}: {
  requirement: ChecklistRequirement;
}) {
  const { definition } = requirement;

  return (
    <section
      aria-labelledby="requirement-detail-title"
      className="content-card requirement-detail"
    >
      <div className="requirement-detail-header">
        <div>
          <p className="page-eyebrow">{definition.category}</p>
          <h3 className="requirement-detail-title" id="requirement-detail-title">
            {definition.title}
          </h3>
        </div>
        <span className={`status-chip status-${requirement.status.toLowerCase()}`}>
          {statusLabels[requirement.status]}
        </span>
      </div>

      <section className="requirement-detail-section">
        <h4>What this means</h4>
        <p>{definition.simpleExplanation}</p>
      </section>
      <section className="requirement-detail-section">
        <h4>
          {definition.isDemonstration
            ? "About this item"
            : "Why it was matched"}
        </h4>
        <p>{definition.whyItApplies}</p>
      </section>
      <section className="requirement-detail-section">
        <h4>Suggested preparation</h4>
        {definition.ownerActions.length > 0 ? (
          <ol>
            {definition.ownerActions.map((action, index) => (
              <li key={`${definition.id}-action-${index}`}>{action}</li>
            ))}
          </ol>
        ) : (
          <p>No preparation steps have been provided.</p>
        )}
      </section>
      <section className="requirement-detail-section">
        <h4>
          {definition.isDemonstration
            ? "Supporting documents"
            : "Evidence to discuss with a qualified adviser"}
        </h4>
        {definition.evidence.length > 0 ? (
          <ul>
            {definition.evidence.map((evidence, index) => (
              <li key={`${definition.id}-evidence-${index}`}>
                {evidence.description}
                {evidence.required && <span className="required-badge">Required</span>}
                {definition.isDemonstration && (
                  <Link
                    className="text-link"
                    href={`/legal/documents?requirement=${encodeURIComponent(definition.id)}&evidence=${encodeURIComponent(evidence.id ?? `${definition.id}-evidence-${index}`)}`}
                  >
                    <Upload aria-hidden="true" size={14} />
                    Add supporting document
                  </Link>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p>No evidence guidance has been provided.</p>
        )}
      </section>

      {definition.isDemonstration ? (
        <div className="requirement-source requirement-demo-note">
          <ShieldAlert aria-hidden="true" size={16} />
          <div>
            <strong>Sample workflow item</strong>
            <span>
              This is not a legal requirement or legal guidance.
            </span>
          </div>
        </div>
      ) : (
        <div className="requirement-source">
          <FileText aria-hidden="true" size={16} />
          <div>
            <strong>Source: {definition.sourceTitle}</strong>
            <span>
              {definition.sourceAuthority}
              {definition.sourceSection ? ` · ${definition.sourceSection}` : ""}
            </span>
            <span>Last verified: {definition.verifiedAt}</span>
            <Link
              href={`/legal/knowledge-base?source=${encodeURIComponent(definition.sourceId)}`}
            >
              View published source
              <ArrowUpRight aria-hidden="true" size={14} />
            </Link>
          </div>
        </div>
      )}
      {requirement.reviewerNote && (
        <p className="document-reviewer-note">
          Reviewer note: {requirement.reviewerNote}
        </p>
      )}

      <div className="checklist-action-note">
        Status changes after review; adding a file alone does not complete an
        item.
      </div>
    </section>
  );
}

function EmptyChecklist({
  title,
  description,
  linkHref,
  linkLabel,
}: {
  title: string;
  description: string;
  linkHref: string;
  linkLabel: string;
}) {
  return (
    <section className="content-card checklist-empty">
      <FileText aria-hidden="true" size={25} />
      <h3>{title}</h3>
      <p>{description}</p>
      <Link className="text-link" href={linkHref}>
        {linkLabel}
        <ArrowUpRight aria-hidden="true" size={14} />
      </Link>
    </section>
  );
}
