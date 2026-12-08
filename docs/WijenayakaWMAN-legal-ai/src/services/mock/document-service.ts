import { isRecord, isString, readPreviewValue, writePreviewValue } from "@/services/mock/browser-store";
import { getBusinessProfile } from "@/services/mock/profile-service";
import { getChecklistRequirements } from "@/services/mock/requirement-service";
import { validateUploadFile } from "@/services/validation/document-validation";
import type { PreviewUser, UserRole } from "@/types/auth";
import type { DocumentMetadata, DocumentRecord } from "@/types/documents";

const DOCUMENTS_KEY = "documents";
const STORAGE_KEY = `asara-legal-preview:v1:${DOCUMENTS_KEY}`;
const DOCUMENTS_CHANGED_EVENT = "asara-legal-preview:documents-changed";

type SourceReviewDecision = "APPROVE" | "REJECT";
const purposes = ["OWNER_EVIDENCE", "OFFICIAL_LEGAL_SOURCE"] as const;
const statuses = [
  "LOCAL_DRAFT",
  "UPLOADED",
  "PENDING_APPROVAL",
  "APPROVED",
  "REJECTED",
  "PUBLISHED",
  "ARCHIVED",
] as const;
const categories = [
  "",
  "BANK",
  "REGISTRATION",
  "LICENCE",
  "TAX",
  "ACT",
  "REGULATION",
  "CIRCULAR",
  "GUIDELINE",
  "LEGAL_NOTICE",
  "OTHER",
] as const;
const roles = ["BUSINESS_OWNER", "CONTENT_CURATOR", "ADMINISTRATOR"] as const;

function isDocumentRecord(value: unknown): value is DocumentRecord {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isString(value.id) &&
    isString(value.fileName) &&
    isString(value.title) &&
    isString(value.purpose) &&
    purposes.some((purpose) => purpose === value.purpose) &&
    isString(value.category) &&
    categories.some((category) => category === value.category) &&
    isString(value.issuingAuthority) &&
    isString(value.publicationDate) &&
    isString(value.effectiveDate) &&
    isString(value.expiryDate) &&
    isString(value.version) &&
    isString(value.relatedRequirementId) &&
    (value.relatedEvidenceId === undefined || isString(value.relatedEvidenceId)) &&
    (value.businessId === undefined || isString(value.businessId)) &&
    isString(value.sourceClassification) &&
    isString(value.summary) &&
    (value.provisions === undefined ||
      (Array.isArray(value.provisions) && value.provisions.every(isString))) &&
    (isString(value.ownerId) || value.ownerId === null) &&
    isString(value.createdBy) &&
    roles.some((role) => role === value.createdBy) &&
    isString(value.status) &&
    statuses.some((status) => status === value.status) &&
    value.extractionLabel === "FILENAME_SUGGESTION_ONLY" &&
    isString(value.createdAt) &&
    (isString(value.reviewedBy) || value.reviewedBy === null) &&
    (isString(value.reviewedAt) || value.reviewedAt === null) &&
    isString(value.reviewerNote) &&
    ((value.purpose === "OWNER_EVIDENCE" &&
      isString(value.ownerId) &&
      value.createdBy === "BUSINESS_OWNER" &&
      value.status !== "PUBLISHED") ||
      (value.purpose === "OFFICIAL_LEGAL_SOURCE" &&
        value.ownerId === null &&
        value.createdBy === "CONTENT_CURATOR"))
  );
}

export function subscribeToDocuments(onStoreChange: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      onStoreChange();
    }
  };
  window.addEventListener("storage", handleStorage);
  window.addEventListener(DOCUMENTS_CHANGED_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(DOCUMENTS_CHANGED_EVENT, onStoreChange);
  };
}

export function getDocumentsSnapshot(): string | null {
  return window.localStorage.getItem(STORAGE_KEY);
}

export function parseDocumentsSnapshot(snapshot: string | null): {
  documents: DocumentRecord[];
  error: string;
} {
  if (snapshot === null) {
    return { documents: [], error: "" };
  }

  let value: unknown;
  try {
    value = JSON.parse(snapshot);
  } catch {
    return {
      documents: [],
      error: "Saved document metadata is invalid JSON and needs to be cleared.",
    };
  }
  if (!Array.isArray(value) || !value.every(isDocumentRecord)) {
    return {
      documents: [],
      error: "Saved document records have an invalid format and need to be cleared.",
    };
  }
  return { documents: value.map(normalizeDocumentRecord), error: "" };
}

function getAllDocuments(): DocumentRecord[] {
  const saved = readPreviewValue<unknown[]>(
    DOCUMENTS_KEY,
    (value): value is unknown[] => Array.isArray(value),
    [],
  );
  if (!saved.every(isDocumentRecord)) {
    throw new Error(
      "Saved document records have an invalid format and need to be cleared.",
    );
  }
  return saved.map(normalizeDocumentRecord);
}

function normalizeDocumentRecord(document: DocumentRecord): DocumentRecord {
  return {
    ...document,
    relatedEvidenceId: document.relatedEvidenceId ?? "",
    businessId: document.businessId ?? "",
    provisions: document.provisions ?? [],
  };
}

function saveDocuments(documents: DocumentRecord[]): void {
  writePreviewValue(DOCUMENTS_KEY, documents);
  window.dispatchEvent(new Event(DOCUMENTS_CHANGED_EVENT));
}

export function listDocumentsForPreviewUser(
  user: PreviewUser,
): DocumentRecord[] {
  return filterDocumentsForPreviewUser(getAllDocuments(), user);
}

export function filterDocumentsForPreviewUser(
  documents: DocumentRecord[],
  user: PreviewUser,
): DocumentRecord[] {
  return documents.filter((document) => {
    if (user.role === "BUSINESS_OWNER") {
      return (
        document.purpose === "OWNER_EVIDENCE" && document.ownerId === user.id
      );
    }

    if (user.role === "CONTENT_CURATOR") {
      return (
        document.purpose === "OFFICIAL_LEGAL_SOURCE" &&
        document.createdBy === user.role
      );
    }

    return (
      document.purpose === "OFFICIAL_LEGAL_SOURCE" ||
      (document.purpose === "OWNER_EVIDENCE" &&
        document.status === "PENDING_APPROVAL")
    );
  });
}

export function createLocalDocumentDraft(
  user: PreviewUser,
  fileName: string,
  fileSize: number,
  metadata: DocumentMetadata,
): DocumentRecord {
  if (user.role === "ADMINISTRATOR") {
    throw new Error("Administrators cannot create document records.");
  }

  if (
    (user.role === "BUSINESS_OWNER" &&
      metadata.purpose !== "OWNER_EVIDENCE") ||
    (user.role === "CONTENT_CURATOR" &&
      metadata.purpose !== "OFFICIAL_LEGAL_SOURCE")
  ) {
    throw new Error("The selected document purpose is unavailable for this role.");
  }

  if (!fileName.trim() || !metadata.title.trim()) {
    throw new Error("A file and document title are required.");
  }

  const fileError = validateUploadFile({ name: fileName, size: fileSize });
  if (fileError) {
    throw new Error(fileError);
  }

  if (
    metadata.purpose === "OFFICIAL_LEGAL_SOURCE" &&
    (!metadata.category ||
      !metadata.issuingAuthority.trim() ||
      !metadata.sourceClassification.trim())
  ) {
    throw new Error(
      "Official sources need a document category, issuing authority, and source classification.",
    );
  }

  const business = user.role === "BUSINESS_OWNER" ? getBusinessProfile() : null;
  if (business && (!business.businessName.trim() || !business.businessType)) {
    throw new Error("Complete and save the Business Profile before adding evidence.");
  }
  if (user.role === "BUSINESS_OWNER") {
    if (!business) {
      throw new Error("Complete and save the Business Profile before adding evidence.");
    }
    const requirement = getChecklistRequirements(business).find(
      (item) => item.definition.id === metadata.relatedRequirementId,
    );
    const isLinkedEvidence = requirement?.definition.evidence.some(
      (evidence, index) =>
        (evidence.id ?? `${requirement.definition.id}-evidence-${index}`) ===
        metadata.relatedEvidenceId,
    );
    if (!requirement || !isLinkedEvidence) {
      throw new Error(
        "Choose a valid checklist item and evidence item.",
      );
    }
  }

  const document: DocumentRecord = {
    ...metadata,
    relatedEvidenceId: metadata.relatedEvidenceId ?? "",
    provisions: metadata.provisions ?? [],
    id: crypto.randomUUID(),
    fileName,
    ownerId: user.role === "BUSINESS_OWNER" ? user.id : null,
    businessId:
      business?.businessId ?? business?.businessName.trim() ?? "",
    createdBy: user.role,
    status: user.role === "BUSINESS_OWNER" ? "UPLOADED" : "LOCAL_DRAFT",
    extractionLabel: "FILENAME_SUGGESTION_ONLY",
    createdAt: new Date().toISOString(),
    reviewedBy: null,
    reviewedAt: null,
    reviewerNote: "",
  };

  saveDocuments([...getAllDocuments(), document]);
  return document;
}

export function submitDocumentForReview(
  documentId: string,
  user: PreviewUser,
): DocumentRecord {
  if (user.role === "ADMINISTRATOR") {
    throw new Error("Administrators review documents; they do not submit drafts.");
  }

  const documents = getAllDocuments();
  const document = documents.find((item) => item.id === documentId);
  const canSubmit =
    (document?.status === "LOCAL_DRAFT" ||
      (user.role === "BUSINESS_OWNER" && document?.status === "UPLOADED")) &&
    ((user.role === "BUSINESS_OWNER" &&
      document.purpose === "OWNER_EVIDENCE" &&
      document.ownerId === user.id) ||
      (user.role === "CONTENT_CURATOR" &&
        document.purpose === "OFFICIAL_LEGAL_SOURCE" &&
        document.createdBy === user.role));

  if (!document || !canSubmit) {
    throw new Error("This document cannot be submitted from the current view.");
  }
  if (
    document.purpose === "OWNER_EVIDENCE" &&
    (!document.relatedRequirementId || !document.relatedEvidenceId)
  ) {
    throw new Error(
      "Link the evidence to a checklist item before submitting it for review.",
    );
  }

  const updated = { ...document, status: "PENDING_APPROVAL" as const };
  saveDocuments(documents.map((item) => (item.id === documentId ? updated : item)));
  return updated;
}

export function reviseRejectedSourceMetadata(
  documentId: string,
  user: PreviewUser,
  metadata: DocumentMetadata,
): DocumentRecord {
  if (user.role !== "CONTENT_CURATOR") {
    throw new Error("Only a content curator can revise a returned source record.");
  }
  const documents = getAllDocuments();
  const document = documents.find((item) => item.id === documentId);
  if (
    !document ||
    document.purpose !== "OFFICIAL_LEGAL_SOURCE" ||
    document.createdBy !== user.role ||
    document.status !== "REJECTED"
  ) {
    throw new Error("Only a source draft returned to this curator can be revised.");
  }
  if (
    !metadata.title.trim() ||
    !metadata.category ||
    !metadata.issuingAuthority.trim() ||
    !metadata.sourceClassification.trim()
  ) {
    throw new Error(
      "A revised source needs a title, category, issuing authority, and classification.",
    );
  }
  for (const date of [
    metadata.publicationDate,
    metadata.effectiveDate,
    metadata.expiryDate,
  ]) {
    if (date && !isValidIsoDate(date)) {
      throw new Error("Enter valid dates for source publication and review metadata.");
    }
  }

  const updated: DocumentRecord = {
    ...document,
    ...metadata,
    purpose: "OFFICIAL_LEGAL_SOURCE",
    relatedRequirementId: "",
    relatedEvidenceId: "",
    businessId: "",
    provisions: metadata.provisions ?? [],
    status: "LOCAL_DRAFT",
    reviewedBy: null,
    reviewedAt: null,
    reviewerNote: "",
  };
  saveDocuments(documents.map((item) => (item.id === documentId ? updated : item)));
  return updated;
}

export function reviewDocument(
  documentId: string,
  role: UserRole,
  decision: SourceReviewDecision,
  note: string,
  sourceIdentityReviewed = false,
): DocumentRecord {
  if (role !== "ADMINISTRATOR") {
    throw new Error("Only an administrator can review documents.");
  }

  const documents = getAllDocuments();
  const document = documents.find((item) => item.id === documentId);
  if (!document || document.status !== "PENDING_APPROVAL") {
    throw new Error("Only documents awaiting review can be reviewed.");
  }
  if (decision === "REJECT" && !note.trim()) {
    throw new Error("Add a reviewer note explaining why this record was returned.");
  }
  if (
    document.purpose === "OFFICIAL_LEGAL_SOURCE" &&
    decision === "APPROVE" &&
    !sourceIdentityReviewed
  ) {
    throw new Error(
      "Confirm that source identity and metadata were reviewed before approving publication.",
    );
  }

  const updated: DocumentRecord = {
    ...document,
    status: decision === "APPROVE" ? "APPROVED" : "REJECTED",
    reviewedBy: role,
    reviewedAt: new Date().toISOString(),
    reviewerNote: note.trim(),
  };
  saveDocuments(documents.map((item) => (item.id === documentId ? updated : item)));
  return updated;
}

export function publishLegalSource(
  documentId: string,
  role: UserRole,
): DocumentRecord {
  if (role !== "ADMINISTRATOR") {
    throw new Error("Only an administrator can publish sources.");
  }

  const documents = getAllDocuments();
  const document = documents.find((item) => item.id === documentId);
  if (
    !document ||
    document.purpose !== "OFFICIAL_LEGAL_SOURCE" ||
    document.status !== "APPROVED"
  ) {
    throw new Error("Only approved source records can be published.");
  }

  const updated = { ...document, status: "PUBLISHED" as const };
  saveDocuments(documents.map((item) => (item.id === documentId ? updated : item)));
  return updated;
}

export function archiveLegalSource(
  documentId: string,
  role: UserRole,
): DocumentRecord {
  if (role !== "ADMINISTRATOR") {
    throw new Error("Only an administrator can archive sources.");
  }

  const documents = getAllDocuments();
  const document = documents.find((item) => item.id === documentId);
  if (
    !document ||
    document.purpose !== "OFFICIAL_LEGAL_SOURCE" ||
    document.status !== "PUBLISHED"
  ) {
    throw new Error("Only published source records can be archived.");
  }

  const updated = { ...document, status: "ARCHIVED" as const };
  saveDocuments(documents.map((item) => (item.id === documentId ? updated : item)));
  return updated;
}

export function getPublishedLegalSourceDocuments(): DocumentRecord[] {
  return getAllDocuments().filter(
    (document) =>
      document.purpose === "OFFICIAL_LEGAL_SOURCE" &&
      document.status === "PUBLISHED",
  );
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}
