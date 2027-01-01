import type { Role } from "@/legal/types/auth";
import type { Entity } from "@/legal/types/common";
import type { RequirementDraft } from "@/legal/types/curator";
import type {
  LegalSource,
  Provision,
  SourceVersion,
} from "@/legal/types/source";
import type { DocumentTemplate } from "@/legal/types/template";

export interface ReviewDecision extends Entity {
  targetType: "source_version" | "requirement" | "template";
  targetId: string;
  reviewerId: string;
  decision: "approved" | "returned";
  comment: string;
}

export interface AuditEntry extends Entity {
  actorId: string;
  // The name of a curator or administrator. Owners are not named here.
  actorName?: string | null;
  role: Role;
  action: string;
  entityType:
    "source_version" | "template" | "evidence" | "requirement" | "action";
  entityId: string;
  // What the entry is about, in words.
  label: string;
  businessId: string | null;
}

export interface QueuedVersion {
  source: LegalSource;
  version: SourceVersion;
  // Submitted by the person looking, who therefore may not review it.
  own: boolean;
}

export interface SourceQueue {
  waiting: QueuedVersion[];
  published: QueuedVersion[];
  templates: { template: DocumentTemplate; own: boolean }[];
  publishedTemplates: { template: DocumentTemplate; own: boolean }[];
}

export interface VersionReview extends QueuedVersion {
  provisions: Provision[];
  requirements: RequirementDraft[];
  // The version owners see now, to compare with.
  live: { version: SourceVersion; provisions: Provision[] } | null;
}

export interface PublishChoice {
  effectiveFrom: string;
  previous: "Superseded" | "Archived";
}
