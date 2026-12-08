import {
  isRecord,
  isString,
  readPreviewValue,
  writePreviewValue,
} from "@/services/mock/browser-store";
import type { BusinessProfile } from "@/types/business";
import type { DeadlineRecord } from "@/types/deadlines";

const DEADLINES_KEY = "deadlines";
const STORAGE_KEY = `asara-legal-preview:v1:${DEADLINES_KEY}`;
const DEADLINES_CHANGED_EVENT = "asara-legal-preview:deadlines-changed";
const deadlineKinds = [
  "VERIFIED_STATUTORY",
  "INTERNAL_PREPARATION",
  "DOCUMENT_REVIEW",
] as const;
const deadlineStatuses = ["UPCOMING", "OVERDUE", "COMPLETED", "NO_DATE"] as const;

function isDeadlineRecord(value: unknown): value is DeadlineRecord {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isString(value.id) &&
    (value.businessId === undefined || isString(value.businessId)) &&
    isString(value.title) &&
    isString(value.description) &&
    deadlineKinds.some((kind) => kind === value.kind) &&
    (isString(value.date) || value.date === null) &&
    (value.date === null || isValidIsoDate(value.date)) &&
    deadlineStatuses.some((status) => status === value.status) &&
    (isString(value.requirementId) || value.requirementId === null) &&
    (value.actionId === undefined ||
      isString(value.actionId) ||
      value.actionId === null) &&
    (isString(value.sourceId) || value.sourceId === null) &&
    (isString(value.sourceTitle) || value.sourceTitle === null) &&
    (isString(value.sourceSection) || value.sourceSection === null) &&
    (isString(value.verifiedAt) || value.verifiedAt === null) &&
    (value.isDemonstration === undefined ||
      typeof value.isDemonstration === "boolean") &&
    (value.status !== "NO_DATE" || value.date === null) &&
    (value.kind !== "VERIFIED_STATUTORY" ||
      (value.date !== null &&
        value.isDemonstration !== true &&
        isString(value.sourceId) &&
        Boolean(value.sourceId.trim()) &&
        isString(value.sourceTitle) &&
        Boolean(value.sourceTitle.trim()) &&
        isString(value.sourceSection) &&
        Boolean(value.sourceSection.trim()) &&
        isString(value.verifiedAt) &&
        isValidIsoDate(value.verifiedAt)))
  );
}

export function subscribeToDeadlines(onStoreChange: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      onStoreChange();
    }
  };
  window.addEventListener("storage", handleStorage);
  window.addEventListener(DEADLINES_CHANGED_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(DEADLINES_CHANGED_EVENT, onStoreChange);
  };
}

export function getDeadlineSnapshot(): string | null {
  return window.localStorage.getItem(STORAGE_KEY);
}

export function parseDeadlineSnapshot(snapshot: string | null): {
  deadlines: DeadlineRecord[];
  error: string;
} {
  if (snapshot === null) {
    return { deadlines: [], error: "" };
  }

  let value: unknown;
  try {
    value = JSON.parse(snapshot);
  } catch {
    return {
      deadlines: [],
      error: "Saved deadline data is invalid and needs to be cleared.",
    };
  }
  if (!Array.isArray(value) || !value.every(isDeadlineRecord)) {
    return {
      deadlines: [],
      error: "Saved deadline data has an invalid format and needs to be cleared.",
    };
  }
  return { deadlines: withCurrentStatus(value), error: "" };
}

export function listPreviewDeadlines(): DeadlineRecord[] {
  const saved = readPreviewValue(
    DEADLINES_KEY,
    (value): value is DeadlineRecord[] =>
      Array.isArray(value) && value.every(isDeadlineRecord),
    [],
  );
  return withCurrentStatus(saved);
}

export function seedDemonstrationDeadline(
  profile: BusinessProfile,
): DeadlineRecord | null {
  if (!profile.businessId || !profile.businessType) {
    return null;
  }
  const deadlines = readPreviewValue(
    DEADLINES_KEY,
    (value): value is DeadlineRecord[] =>
      Array.isArray(value) && value.every(isDeadlineRecord),
    [],
  );
  const id = `demo-internal-preparation-${profile.businessId}`;
  const existing = deadlines.find((deadline) => deadline.id === id);
  if (existing) {
    return existing;
  }

  const targetDate = new Date();
  targetDate.setDate(targetDate.getDate() + 14);
  const date = formatLocalIsoDate(targetDate);
  const deadline: DeadlineRecord = {
    id,
    businessId: profile.businessId,
    title: "Sample preparation target",
    description:
      "An internal planning date for organizing preparation. This is not a statutory deadline.",
    kind: "INTERNAL_PREPARATION",
    date,
    status: "UPCOMING",
    requirementId: "demo-owner-document-review",
    actionId: "requirement-demo-owner-document-review",
    sourceId: null,
    sourceTitle: null,
    sourceSection: null,
    verifiedAt: null,
    isDemonstration: true,
  };
  writePreviewValue(DEADLINES_KEY, [...deadlines, deadline]);
  window.dispatchEvent(new Event(DEADLINES_CHANGED_EVENT));
  return deadline;
}

function withCurrentStatus(deadlines: DeadlineRecord[]): DeadlineRecord[] {
  const today = formatLocalIsoDate(new Date());
  return deadlines.map((deadline) => {
    if (!deadline.date || deadline.status === "COMPLETED") {
      return deadline;
    }
    return {
      ...deadline,
      status: deadline.date < today ? "OVERDUE" : "UPCOMING",
    };
  });
}

function formatLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}
