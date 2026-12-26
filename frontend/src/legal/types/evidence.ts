import type { BusinessOwned } from "@/legal/types/common";

export const EVIDENCE_FILE_TYPES = ["pdf", "jpg", "png", "docx"] as const;
export const EVIDENCE_MAX_BYTES = 10 * 1024 * 1024;
export const EVIDENCE_CATEGORIES = [
  "Certificate",
  "Licence",
  "Receipt",
  "Letter",
  "Photo",
  "Other",
] as const;

export interface EvidenceVersion {
  id: string;
  versionNo: number;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
}

// What the owner types. Empty strings mean "not given".
export interface EvidenceDetails {
  // Which of the requirement's evidence rules this file is meant to satisfy.
  ruleId: string;
  title: string;
  description: string;
  category: string;
  referenceNo: string;
  issueDate: string;
  expiryDate: string | null;
}

export interface Evidence extends BusinessOwned, EvidenceDetails {
  checklistItemId: string;
  // Oldest first. Every version except the last has been replaced.
  versions: EvidenceVersion[];
  history: { id: string; at: string; text: string }[];
}
