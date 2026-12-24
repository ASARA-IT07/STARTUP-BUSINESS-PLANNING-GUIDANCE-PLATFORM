"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { ArrowUpRight, CheckSquare2, CircleHelp } from "lucide-react";
import {
  getBusinessProfileSnapshot,
  parseBusinessProfileSnapshot,
  subscribeToBusinessProfile,
} from "@/services/mock/profile-service";
import {
  buildActionPlan,
  updateActionStatus,
} from "@/services/mock/action-plan-service";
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
import { getChecklistRequirements } from "@/services/mock/requirement-service";
import type { ActionPlanItem, ActionStatus } from "@/types/action-plan";
import { getPreviewUser } from "@/types/auth";

const actionStatuses: Array<{ value: ActionStatus; label: string }> = [
  { value: "NOT_STARTED", label: "Not started" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "DONE", label: "Preparation complete" },
];

export function ActionPlanWorkspace() {
  const profileSnapshot = useSyncExternalStore(
    subscribeToBusinessProfile,
    getBusinessProfileSnapshot,
    () => null,
  );
  const documentSnapshot = useSyncExternalStore(
    subscribeToDocuments,
    getDocumentsSnapshot,
    () => null,
  );
  const deadlineSnapshot = useSyncExternalStore(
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
  const { profile, error: profileError } =
    parseBusinessProfileSnapshot(profileSnapshot);
  const { documents, error: documentError } =
    parseDocumentsSnapshot(documentSnapshot);
  const { error: deadlineError } = parseDeadlineSnapshot(deadlineSnapshot);
  const [statusOverrides, setStatusOverrides] = useState<
    Record<string, ActionStatus>
  >({});
  const [saveError, setSaveError] = useState("");
  let actions: ActionPlanItem[] = [];
  const ownerDocuments =
    roleState.role === "BUSINESS_OWNER"
      ? filterDocumentsForPreviewUser(
          documents,
          getPreviewUser(roleState.role),
        )
      : [];
  let error =
    profileError ||
    documentError ||
    deadlineError ||
    roleState.error ||
    saveError;

  if (roleState.role === "BUSINESS_OWNER" && profileSnapshot && !error) {
    try {
      actions = buildActionPlan(
        profile,
        getChecklistRequirements(profile, ownerDocuments),
      );
    } catch (caught) {
      error =
        caught instanceof Error
          ? caught.message
          : "Saved action-plan data could not be read.";
    }
  }

  function changeStatus(actionId: string, status: ActionStatus) {
    try {
      updateActionStatus(actionId, status);
      setStatusOverrides((current) => ({ ...current, [actionId]: status }));
      setSaveError("");
    } catch (caught) {
      setSaveError(
        caught instanceof Error
          ? caught.message
          : "The action status could not be saved.",
      );
    }
  }

  if (error) {
    return (
      <section className="content-card checklist-empty" role="alert">
        <CircleHelp aria-hidden="true" size={25} />
        <h3>Saved information needs attention</h3>
        <p>{error}</p>
        <p>Your saved information has not been changed.</p>
      </section>
    );
  }

  if (roleState.role !== "BUSINESS_OWNER") {
    return (
      <section className="content-card action-plan-empty">
        <CheckSquare2 aria-hidden="true" size={25} />
        <h3>Action Plan is available in the owner view</h3>
        <p>
          Choose Business owner in the role selector to view private preparation
          tasks.
        </p>
      </section>
    );
  }

  if (!profileSnapshot) {
    return (
      <section className="content-card action-plan-empty">
        <CheckSquare2 aria-hidden="true" size={25} />
        <h3>Start with your Business Profile</h3>
        <p>
          Save your Business Profile to see preparation actions.
        </p>
        <Link className="text-link" href="/legal/business-profile">
          Open Business Profile
          <ArrowUpRight aria-hidden="true" size={14} />
        </Link>
      </section>
    );
  }

  return (
    <div className="action-plan-workspace">
      <p className="form-hint action-plan-note">
        Preparation progress is separate from checklist review.
      </p>
      {actions.length === 0 ? (
        <section className="content-card action-plan-empty">
          <CheckSquare2 aria-hidden="true" size={25} />
          <h3>No action items generated</h3>
          <p>
            No preparation steps are available for this profile yet.
          </p>
        </section>
      ) : (
        <div className="action-plan-list">
          {actions.map((action) => (
            <ActionPlanCard
              action={{
                ...action,
                status: statusOverrides[action.id] ?? action.status,
              }}
              key={action.id}
              onStatusChange={changeStatus}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ActionPlanCard({
  action,
  onStatusChange,
}: {
  action: ActionPlanItem;
  onStatusChange: (id: string, status: ActionStatus) => void;
}) {
  return (
    <article className="content-card action-plan-card" id={action.id}>
      <div className="action-plan-card-heading">
        <div>
          <span className="action-source-label">
            {action.source === "PROFILE"
              ? "Business profile"
              : action.source === "DOCUMENT_REVIEW"
                ? "Document review"
                : "Checklist"}
          </span>
          <h3>{action.title}</h3>
        </div>
        {action.priority === "HIGH" && (
          <span className="action-priority">Review needed</span>
        )}
      </div>
      {action.targetDate && (
        <p className="action-target-date">
          {action.targetDateIsDemonstration
            ? "Sample target · not statutory"
            : action.targetDateKind === "VERIFIED_STATUTORY"
              ? "Verified statutory target"
              : "Internal preparation target"}
          : {formatDate(action.targetDate)}
        </p>
      )}
      <p className="action-explanation">{action.explanation}</p>

      {action.steps.length > 0 && (
        <div className="action-detail-block">
          <h4>Preparation steps</h4>
          <ol>
            {action.steps.map((step, index) => (
              <li key={`${action.id}-step-${index}`}>{step}</li>
            ))}
          </ol>
        </div>
      )}

      {action.preparation.length > 0 && (
        <div className="action-detail-block">
          <h4>Information or evidence to prepare</h4>
          <ul>
            {action.preparation.map((item, index) => (
              <li key={`${action.id}-prep-${index}`}>{item}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="action-plan-card-footer">
        <Link className="text-link" href={action.href}>
          Open related section
          <ArrowUpRight aria-hidden="true" size={14} />
        </Link>
        <label>
          <span>Preparation status</span>
          <select
            onChange={(event) => {
              const option = actionStatuses.find(
                (item) => item.value === event.target.value,
              );
              if (option) {
                onStatusChange(action.id, option.value);
              }
            }}
            value={action.status}
          >
            {actionStatuses.map((status) => (
              <option key={status.value} value={status.value}>
                {status.label}
              </option>
            ))}
          </select>
        </label>
      </div>
    </article>
  );
}

function formatDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString();
}

