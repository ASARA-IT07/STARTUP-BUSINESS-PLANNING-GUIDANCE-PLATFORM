import type {
  AuditEntry,
  EvidenceReview,
  PublishChoice,
  QueuedEvidence,
  SourceQueue,
  VersionReview,
} from "@/types/review";

export interface ReviewService {
  listSourceQueue(): Promise<SourceQueue>;
  getVersionReview(versionId: string): Promise<VersionReview>;
  // null when the file itself is not available.
  getVersionFile(versionId: string): Promise<Blob | null>;
  getTemplateFile(templateId: string): Promise<Blob | null>;
  startReview(versionId: string): Promise<void>;
  approveVersion(versionId: string): Promise<void>;
  returnVersion(versionId: string, comment: string): Promise<void>;
  publishVersion(versionId: string, choice: PublishChoice): Promise<void>;
  archiveVersion(versionId: string, reason: string): Promise<void>;
  approveTemplate(templateId: string): Promise<void>;
  returnTemplate(templateId: string, comment: string): Promise<void>;
  archiveTemplate(templateId: string, reason: string): Promise<void>;
  listEvidenceQueue(): Promise<QueuedEvidence[]>;
  // Writes an audit entry each time it is called.
  openEvidence(evidenceId: string): Promise<EvidenceReview>;
  getEvidenceFile(evidenceId: string, versionId: string): Promise<Blob | null>;
  acceptEvidence(evidenceId: string): Promise<void>;
  returnEvidence(evidenceId: string, comment: string): Promise<void>;
  listAudit(): Promise<AuditEntry[]>;
}
