import type {
  KnowledgeSource,
  KnowledgeSourceDetail,
  ProvisionDetail,
  SearchResult,
} from "@/legal/types/source";
import type { DocumentTemplate } from "@/legal/types/template";

// Returns published content only.
export interface KnowledgeService {
  listSources(): Promise<KnowledgeSource[]>;
  // Without a versionId, the newest published version.
  getSource(
    sourceId: string,
    versionId?: string,
  ): Promise<KnowledgeSourceDetail>;
  getProvision(sourceId: string, provisionId: string): Promise<ProvisionDetail>;
  search(query: string): Promise<SearchResult[]>;
  listTemplates(businessType: string): Promise<DocumentTemplate[]>;
  getTemplateFile(templateId: string, businessType: string): Promise<Blob>;
}
