import type { UserRole } from "@/types/auth";

export type DocumentPurpose = "OWNER_EVIDENCE" | "OFFICIAL_LEGAL_SOURCE";

export type DocumentStatus =
  | "LOCAL_DRAFT"
  | "UPLOADED"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "REJECTED"
  | "PUBLISHED"
  | "ARCHIVED";

export type DocumentCategory =
  | "BANK"
  | "REGISTRATION"
  | "LICENCE"
  | "TAX"
  | "ACT"
  | "REGULATION"
  | "CIRCULAR"
  | "GUIDELINE"
  | "LEGAL_NOTICE"
  | "OTHER";

export type DocumentMetadata = {
  title: string;
  purpose: DocumentPurpose;
  category: DocumentCategory | "";
  issuingAuthority: string;
  publicationDate: string;
  effectiveDate: string;
  expiryDate: string;
  version: string;
  relatedRequirementId: string;
  relatedEvidenceId: string;
  businessId: string;
  sourceClassification: string;
  summary: string;
  provisions: string[];
};

export type DocumentRecord = DocumentMetadata & {
  id: string;
  fileName: string;
  ownerId: string | null;
  createdBy: UserRole;
  status: DocumentStatus;
  extractionLabel: "FILENAME_SUGGESTION_ONLY";
  createdAt: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewerNote: string;
};

export type DocumentUploadContext = {
  requirementId: string | null;
  returnTo: string | null;
};

export const emptyDocumentMetadata: DocumentMetadata = {
  title: "",
  purpose: "OWNER_EVIDENCE",
  category: "",
  issuingAuthority: "",
  publicationDate: "",
  effectiveDate: "",
  expiryDate: "",
  version: "",
  relatedRequirementId: "",
  relatedEvidenceId: "",
  businessId: "",
  sourceClassification: "",
  summary: "",
  provisions: [],
};
