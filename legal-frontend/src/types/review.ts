import type { Role } from "@/types/auth";
import type { Entity } from "@/types/common";
import type { RequirementDraft } from "@/types/curator";
import type { Evidence } from "@/types/evidence";
import type { EvidenceRule } from "@/types/requirement";
import type { LegalSource, Provision, SourceVersion } from "@/types/source";
import type { DocumentTemplate } from "@/types/template";

export interface ReviewDecision extends Entity {
  targetType: "source_version" | "requirement" | "template" | "evidence";
  targetId: string;
  reviewerId: string;
  decision: "approved" | "returned";
  comment: string;
}

export interface AuditEntry extends Entity {
  actorId: string;
  role: Role;
  action: string;
  entityType: "source_version" | "template" | "evidence" | "requirement";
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

export interface QueuedEvidence {
  evidence: Evidence;
  businessName: string;
  requirementTitle: string;
  own: boolean;
}

export interface EvidenceReview extends QueuedEvidence {
  rules: EvidenceRule[];
}
