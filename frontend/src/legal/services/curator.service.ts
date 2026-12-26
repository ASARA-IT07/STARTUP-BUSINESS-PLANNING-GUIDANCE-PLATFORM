import type {
  CuratorSource,
  CuratorSourceDetail,
  IssueReport,
  RequirementDraft,
  RequirementInput,
} from "@/legal/types/curator";
import type { LegalSource, Provision } from "@/legal/types/source";
import type { DocumentTemplate } from "@/legal/types/template";
import type { SourceForm, TemplateForm } from "@/legal/features/curator/rules";

// Curator role only. None of these ever returns evidence.
export interface CuratorService {
  listSources(): Promise<CuratorSource[]>;
  getSource(sourceId: string): Promise<CuratorSourceDetail>;
  createSource(details: SourceForm, file: File): Promise<LegalSource>;
  // Only while the source has never been published.
  updateSource(sourceId: string, details: SourceForm): Promise<LegalSource>;
  // The official PDF of a draft. An amendment starts without one.
  uploadVersionFile(versionId: string, file: File): Promise<void>;
  saveProvisions(versionId: string, provisions: Provision[]): Promise<void>;
  saveRequirement(
    versionId: string,
    requirementId: string | null,
    input: RequirementInput,
  ): Promise<RequirementDraft>;
  deleteRequirement(requirementId: string): Promise<void>;
  submitVersion(versionId: string): Promise<void>;
  withdrawVersion(versionId: string): Promise<void>;
  // Starts an amendment of a published source.
  newVersion(sourceId: string): Promise<string>;
  /** Published requirements a template can help with. No business data. */
  listRequirementOptions(): Promise<{ id: string; title: string }[]>;
  listTemplates(): Promise<DocumentTemplate[]>;
  saveTemplate(
    templateId: string | null,
    details: TemplateForm,
    // null keeps the file it already has.
    file: File | null,
  ): Promise<DocumentTemplate>;
  newTemplateVersion(templateId: string): Promise<DocumentTemplate>;
  submitTemplate(templateId: string): Promise<void>;
  withdrawTemplate(templateId: string): Promise<void>;
  listReports(): Promise<IssueReport[]>;
  resolveReport(reportId: string): Promise<void>;
}
