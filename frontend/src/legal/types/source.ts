import type { Entity } from "@/legal/types/common";
import type { SourceVersionStatus } from "@/legal/types/status";

export interface LegalSource extends Entity {
  title: string;
  type: "Act" | "Regulation" | "Rule" | "Gazette" | "Circular" | "Guidance";
  authority: string;
  officialRef: string;
  category: string;
  officialUrl: string;
  enactmentDate: string;
  effectiveDate: string;
  // The official PDF.
  fileName: string | null;
  lastReviewedAt: string | null;
}

export interface SourceVersion extends Entity {
  sourceId: string;
  versionNo: number;
  status: SourceVersionStatus;
  effectiveFrom: string;
  submittedBy: string | null;
  reviewedBy: string | null;
  publishedAt: string | null;
  // The administrator's words when a version is returned.
  comment: string | null;
  revision: number;
  // Published, but the assistant cannot yet search it by meaning.
  searchPending?: boolean;
  history: { id: string; at: string; text: string }[];
}

export interface Provision extends Entity {
  versionId: string;
  // The part a section sits in.
  parentId: string | null;
  kind: "part" | "section";
  number: string;
  heading: string;
  text: string;
  order: number;
}

export interface KnowledgeSource {
  source: LegalSource;
  version: SourceVersion;
}

export interface KnowledgeSourceDetail extends KnowledgeSource {
  // Every version that has been published, newest first.
  versions: SourceVersion[];
  provisions: Provision[];
  state: "Current" | "Amended" | "Archived";
}

export interface ProvisionDetail extends KnowledgeSourceDetail {
  provision: Provision;
}

export interface SearchResult {
  source: LegalSource;
  // null when the source itself matched.
  provision: Provision | null;
}
