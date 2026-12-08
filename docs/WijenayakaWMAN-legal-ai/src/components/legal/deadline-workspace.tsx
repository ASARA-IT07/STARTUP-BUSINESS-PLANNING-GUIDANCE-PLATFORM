"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { ArrowUpRight, CalendarClock } from "lucide-react";
import {
  getDeadlineSnapshot,
  parseDeadlineSnapshot,
  subscribeToDeadlines,
} from "@/services/mock/deadline-service";
import {
  getPreviewRoleSnapshot,
  parsePreviewRole,
  subscribeToPreviewRole,
} from "@/services/mock/role-service";
import type { DeadlineKind, DeadlineRecord, DeadlineStatus } from "@/types/deadlines";

const kindLabels: Record<DeadlineKind, string> = {
  VERIFIED_STATUTORY: "Verified statutory date",
  INTERNAL_PREPARATION: "Internal preparation date",
  DOCUMENT_REVIEW: "Document review date",
};

const statusLabels: Record<DeadlineStatus, string> = {
  UPCOMING: "Upcoming",
  OVERDUE: "Overdue",
  COMPLETED: "Completed",
  NO_DATE: "No date recorded",
};

const kindFilters: Array<{ value: DeadlineKind | "ALL"; label: string }> = [
  { value: "ALL", label: "All types" },
  { value: "VERIFIED_STATUTORY", label: "Verified statutory" },
  { value: "INTERNAL_PREPARATION", label: "Internal preparation" },
  { value: "DOCUMENT_REVIEW", label: "Document review" },
];
const statusFilters: Array<{ value: DeadlineStatus | "ALL"; label: string }> = [
  { value: "ALL", label: "All statuses" },
  { value: "UPCOMING", label: "Upcoming" },
  { value: "OVERDUE", label: "Overdue" },
  { value: "COMPLETED", label: "Completed" },
  { value: "NO_DATE", label: "No date recorded" },
];

export function DeadlineWorkspace() {
  const roleSnapshot = useSyncExternalStore(
    subscribeToPreviewRole,
    getPreviewRoleSnapshot,
    () => null,
  );
  const roleState = parsePreviewRole(roleSnapshot);
  const snapshot = useSyncExternalStore(
    subscribeToDeadlines,
    getDeadlineSnapshot,
    () => null,
  );
  const { deadlines, error } = parseDeadlineSnapshot(snapshot);
  const [kind, setKind] = useState<DeadlineKind | "ALL">("ALL");
  const [status, setStatus] = useState<DeadlineStatus | "ALL">("ALL");
  const [query, setQuery] = useState("");

  const filtered = useMemo(
    () => {
      const normalizedQuery = query.trim().toLocaleLowerCase();
      return [...deadlines]
        .filter(
          (deadline) =>
            (kind === "ALL" || deadline.kind === kind) &&
            (status === "ALL" || deadline.status === status) &&
            [deadline.title, deadline.description, deadline.kind]
              .join(" ")
              .toLocaleLowerCase()
              .includes(normalizedQuery),
        )
        .sort((left, right) => {
          if (left.date === null) return right.date === null ? 0 : 1;
          if (right.date === null) return -1;
          return left.date.localeCompare(right.date);
        });
    },
    [deadlines, kind, query, status],
  );

  if (roleState.error) {
    return (
      <section className="content-card checklist-empty" role="alert">
        <CalendarClock aria-hidden="true" size={25} />
        <h3>Saved information needs attention</h3>
        <p>{roleState.error}</p>
      </section>
    );
  }

  if (roleState.role !== "BUSINESS_OWNER") {
    return (
      <section className="content-card deadline-empty">
        <CalendarClock aria-hidden="true" size={25} />
        <h3>Deadlines are available in the owner view</h3>
        <p>
          Choose Business owner in the role selector to view dates.
        </p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="content-card checklist-empty" role="alert">
        <CalendarClock aria-hidden="true" size={25} />
        <h3>Saved information needs attention</h3>
        <p>{error}</p>
        <p>Your saved information has not been changed.</p>
      </section>
    );
  }

  if (deadlines.length === 0) {
    return (
      <div className="deadline-workspace">
        <section className="content-card deadline-empty">
          <CalendarClock aria-hidden="true" size={26} />
          <h3>No deadlines available</h3>
          <p>
            No dates have been added. Statutory deadlines require an issuing
            source and verification date.
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className="deadline-workspace">
      <section className="content-card deadline-panel">
        <div className="deadline-controls">
          <label>
            <span>Search</span>
            <input
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search dates"
              type="search"
              value={query}
            />
          </label>
          <label>
            <span>Type</span>
            <select
              onChange={(event) => {
                const option = kindFilters.find(
                  (item) => item.value === event.target.value,
                );
                if (option) setKind(option.value);
              }}
              value={kind}
            >
              {kindFilters.map((filter) => (
                <option key={filter.value} value={filter.value}>
                  {filter.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Status</span>
            <select
              onChange={(event) => {
                const option = statusFilters.find(
                  (item) => item.value === event.target.value,
                );
                if (option) setStatus(option.value);
              }}
              value={status}
            >
              {statusFilters.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <p aria-live="polite">
            {filtered.length} {filtered.length === 1 ? "item" : "items"}
          </p>
        </div>

        {filtered.length > 0 ? (
          <div className="deadline-list">
            {filtered.map((deadline) => (
              <DeadlineCard deadline={deadline} key={deadline.id} />
            ))}
          </div>
        ) : (
          <p className="deadline-no-results">
            No deadline items match these filters.
          </p>
        )}
      </section>
    </div>
  );
}

function DeadlineCard({ deadline }: { deadline: DeadlineRecord }) {
  return (
    <article className="deadline-card">
      <div className="deadline-card-date">
        <CalendarClock aria-hidden="true" size={17} />
        <strong>
          {deadline.date
            ? formatDate(deadline.date)
            : "No date recorded"}
        </strong>
      </div>
      <div className="deadline-card-body">
        <div className="deadline-card-heading">
          <div>
            <span className={`deadline-kind kind-${deadline.kind.toLowerCase()}`}>
              {kindLabels[deadline.kind]}
            </span>
            <h3>{deadline.title}</h3>
          </div>
          <span className={`status-chip status-${deadline.status.toLowerCase()}`}>
            {statusLabels[deadline.status]}
          </span>
        </div>
        <p>{deadline.description}</p>
        {deadline.kind === "VERIFIED_STATUTORY" && (
          <div className="deadline-source">
            <span>
              Source: {deadline.sourceTitle} · {deadline.sourceSection}
            </span>
            <span>
              Verified:{" "}
              {deadline.verifiedAt
                ? formatDate(deadline.verifiedAt)
                : "Not recorded"}
            </span>
            {deadline.sourceId && (
              <Link
                href={`/legal/knowledge-base?source=${encodeURIComponent(deadline.sourceId)}`}
              >
                View source
                <ArrowUpRight aria-hidden="true" size={13} />
              </Link>
            )}
          </div>
        )}
        {deadline.actionId && (
          <Link
            className="deadline-action-link"
            href={`/legal/action-plan#${encodeURIComponent(deadline.actionId)}`}
          >
            View linked action
            <ArrowUpRight aria-hidden="true" size={13} />
          </Link>
        )}
        {deadline.kind !== "VERIFIED_STATUTORY" && (
          <span className="deadline-internal-note">
            {deadline.isDemonstration
              ? "Sample target · not a statutory deadline."
              : "Internal tracking · not a statutory deadline."}
          </span>
        )}
      </div>
    </article>
  );
}

function formatDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString();
}
