import type {
  AuditEntry,
  PublishChoice,
  SourceQueue,
  VersionReview,
} from "@/legal/types/review";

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
  listAudit(): Promise<AuditEntry[]>;
}
