import { matches } from "@/legal/features/knowledge/reading";
import type { KnowledgeService } from "@/legal/services/knowledge.service";
import { NotFoundError } from "@/legal/services/errors";
import { respond } from "@/legal/services/mock/scenario";
import type {
  LegalSource,
  Provision,
  SearchResult,
  SourceVersion,
} from "@/legal/types/source";
import type { DocumentTemplate } from "@/legal/types/template";

interface Context {
  sources: () => LegalSource[];
  versions: () => SourceVersion[];
  provisions: () => Provision[];
  templates: () => DocumentTemplate[];
}

// Only content that has been published can ever leave these functions.
export function createMockKnowledge({
  sources,
  versions,
  provisions,
  templates,
}: Context): KnowledgeService {
  // Published now or before, newest first.
  const readable = (sourceId: string) =>
    versions()
      .filter((v) => v.sourceId === sourceId && v.publishedAt !== null)
      .sort((a, b) => b.versionNo - a.versionNo);
  const current = () =>
    sources().flatMap((source) => {
      const version = readable(source.id).find((v) => v.status === "Published");
      return version ? [{ source, version }] : [];
    });
  const inOrder = (versionId: string) =>
    provisions()
      .filter((p) => p.versionId === versionId)
      .sort((a, b) => a.order - b.order);
  const detail = (sourceId: string, versionId?: string) => {
    const source = sources().find((s) => s.id === sourceId);
    const list = readable(sourceId);
    const version = versionId ? list.find((v) => v.id === versionId) : list[0];
    if (!source || !version) throw new NotFoundError();
    const state =
      version.status === "Published"
        ? ("Current" as const)
        : version.status === "Archived"
          ? ("Archived" as const)
          : ("Amended" as const);
    return {
      source,
      version,
      versions: list,
      provisions: inOrder(version.id),
      state,
    };
  };
  const published = (businessType: string) =>
    templates().filter(
      (t) => t.status === "Published" && t.businessTypes.includes(businessType),
    );

  return {
    listSources: () => respond(current, []),
    getSource: (sourceId, versionId) =>
      respond(() => detail(sourceId, versionId)),
    getProvision: (sourceId, provisionId) =>
      respond(() => {
        const provision = provisions().find((p) => p.id === provisionId);
        if (!provision) throw new NotFoundError();
        return { ...detail(sourceId, provision.versionId), provision };
      }),
    search: (query) =>
      respond(
        () =>
          current().flatMap(({ source, version }): SearchResult[] => {
            const found = inOrder(version.id)
              .filter((p) => matches(query, p.heading, p.text))
              .map((provision) => ({ source, provision }));
            return matches(query, source.title, source.officialRef)
              ? [{ source, provision: null }, ...found]
              : found;
          }),
        [],
      ),
    listTemplates: (businessType) => respond(() => published(businessType), []),
    getTemplateFile: (templateId, businessType) =>
      respond(() => {
        const found = published(businessType).find((t) => t.id === templateId);
        if (!found) throw new NotFoundError();
        return new Blob(
          [
            `DEMO SAMPLE - not a real form\n\n${found.title}\nVersion ${found.versionNo}, ${found.versionDate}\n\nName: ____________\nDate: ____________\n`,
          ],
          { type: "text/plain" },
        );
      }),
  };
}
