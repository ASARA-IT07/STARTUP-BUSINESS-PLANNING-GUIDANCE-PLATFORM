import type { Evidence, EvidenceDetails } from "@/legal/types/evidence";

export interface EvidenceService {
  listEvidence(businessId: string): Promise<Evidence[]>;
  getEvidence(businessId: string, evidenceId: string): Promise<Evidence>;
  createEvidence(
    businessId: string,
    requirementId: string,
    details: EvidenceDetails,
    file: File,
  ): Promise<Evidence>;
  updateEvidence(
    businessId: string,
    evidenceId: string,
    details: EvidenceDetails,
  ): Promise<Evidence>;
  replaceFile(
    businessId: string,
    evidenceId: string,
    file: File,
  ): Promise<Evidence>;
  deleteEvidence(businessId: string, evidenceId: string): Promise<void>;
  // null when the file itself is not available.
  getFile(
    businessId: string,
    evidenceId: string,
    versionId: string,
  ): Promise<Blob | null>;
}
