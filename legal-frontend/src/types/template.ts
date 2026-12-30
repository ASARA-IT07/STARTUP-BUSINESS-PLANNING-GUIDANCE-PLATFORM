import type { Entity } from "@/types/common";
import type { SourceVersionStatus } from "@/types/status";

export interface DocumentTemplate extends Entity {
  title: string;
  businessTypes: string[];
  sourceId: string;
  // The requirements this form helps with.
  requirementIds: string[];
  versionNo: number;
  versionDate: string;
  fileName: string;
  status: SourceVersionStatus;
  comment: string | null;
  submittedBy?: string | null;
  // The published template this new version will replace.
  replacesId: string | null;
}
