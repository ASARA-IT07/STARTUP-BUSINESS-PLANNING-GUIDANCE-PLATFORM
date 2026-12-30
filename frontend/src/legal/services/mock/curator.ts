import {
  canEdit,
  isOpenVersion,
  officialFileError,
  requirementSchema,
  sourceSchema,
  structureError,
  templateFileError,
  templateSchema,
} from "@/legal/features/curator/rules";
import type { CuratorService } from "@/legal/services/curator.service";
import { NotFoundError } from "@/legal/services/errors";
import type { Log } from "@/legal/services/mock/audit-store";
import { saveRows } from "@/legal/services/mock/demo-store";
import { respond } from "@/legal/services/mock/scenario";
import type { AnswerFeedback, Message } from "@/legal/types/assistant";
import type { RequirementDraft } from "@/legal/types/curator";
import type { Citation } from "@/legal/types/common";
import type { LegalRequirement } from "@/legal/types/requirement";
import type {
  LegalSource,
  Provision,
  SourceVersion,
} from "@/legal/types/source";
import type { DocumentTemplate } from "@/legal/types/template";

export const CURATOR_KEYS = {
  sources: "legal.demo.sources",
  versions: "legal.demo.versions",
  provisions: "legal.demo.provisions",
  drafts: "legal.demo.requirement-drafts",
  templates: "legal.demo.templates",
};

interface Context {
  sources: () => LegalSource[];
  versions: () => SourceVersion[];
  provisions: () => Provision[];
  drafts: () => RequirementDraft[];
  templates: () => DocumentTemplate[];
  // Published requirements, the ones owners see.
  requirements: () => LegalRequirement[];
  feedback: () => AnswerFeedback[];
  saveFeedback: () => void;
  messages: () => Message[];
  today: () => string;
  user: () => string;
  log: Log;
}

// The stand-in has no sign-in, so the Curator role is checked by the pages.
// The real backend must check it on every one of these.
export function createMockCurator(context: Context): CuratorService {
  const { sources, versions, provisions, drafts, templates, today } = context;
  const { user, log } = context;
  const logVersion = (version: SourceVersion, action: string) => {
    const title = found(sources(), version.sourceId).title;
    const label = `${title}, version ${version.versionNo}`;
    log("CURATOR", action, "source_version", version.id, label);
  };
  const logTemplate = (template: DocumentTemplate, action: string) => {
    const label = `${template.title}, version ${template.versionNo}`;
    log("CURATOR", action, "template", template.id, label);
  };
  const found = <T extends { id: string }>(rows: T[], id: string) => {
    const row = rows.find((r) => r.id === id);
    if (!row) throw new NotFoundError();
    return row;
  };
  const stamp = (prefix: string) => ({
    id: `${prefix}-${crypto.randomUUID()}`,
    createdAt: today(),
    updatedAt: today(),
    createdBy: "demo-curator",
    isDemo: true,
  });
  const save = () => {
    saveRows(CURATOR_KEYS.sources, sources());
    saveRows(CURATOR_KEYS.versions, versions());
    saveRows(CURATOR_KEYS.provisions, provisions());
    saveRows(CURATOR_KEYS.drafts, drafts());
    saveRows(CURATOR_KEYS.templates, templates());
  };
  const note = (version: SourceVersion, text: string) => {
    version.updatedAt = today();
    version.history.push({ id: crypto.randomUUID(), at: today(), text });
    save();
  };
  const editable = (versionId: string) => {
    const version = found(versions(), versionId);
    if (!canEdit(version.status))
      throw new Error(`A ${version.status} version is locked.`);
    return version;
  };
  const revise = (version: SourceVersion, text: string) => {
    version.revision += 1;
    note(version, `${text} (revision ${version.revision})`);
  };
  const versionsOf = (sourceId: string) =>
    versions()
      .filter((v) => v.sourceId === sourceId)
      .sort((a, b) => b.versionNo - a.versionNo);
  const newVersionRow = (sourceId: string, versionNo: number) => {
    const version: SourceVersion = {
      ...stamp("ver"),
      sourceId,
      versionNo,
      status: "Draft",
      effectiveFrom: found(sources(), sourceId).effectiveDate,
      submittedBy: null,
      reviewedBy: null,
      publishedAt: null,
      comment: null,
      revision: 0,
      history: [],
    };
    versions().push(version);
    return version;
  };
  const clean = <T>(
    result: { success: true; data: T } | { success: false; error: unknown },
  ): T => {
    if (result.success) return result.data;
    const issues = (result.error as { issues: { message: string }[] }).issues;
    throw new Error(issues[0].message);
  };

  return {
    listSources: () =>
      respond(
        () =>
          sources().map((source) => ({
            source,
            versions: versionsOf(source.id),
          })),
        [],
      ),
    getSource: (sourceId) =>
      respond(() => {
        const list = versionsOf(sourceId);
        const ids = new Set(list.map((v) => v.id));
        return {
          source: found(sources(), sourceId),
          versions: list,
          provisions: provisions()
            .filter((p) => ids.has(p.versionId))
            .sort((a, b) => a.order - b.order),
          requirements: drafts().filter((d) => ids.has(d.versionId)),
        };
      }),
    createSource: (details, file) =>
      respond(() => {
        const fileName = file.name;
        const problem = officialFileError(fileName);
        if (problem) throw new Error(problem);
        const source: LegalSource = {
          ...stamp("src"),
          ...clean(sourceSchema.safeParse(details)),
          fileName,
          lastReviewedAt: null,
        };
        sources().push(source);
        note(newVersionRow(source.id, 1), "Draft created");
        return source;
      }),
    updateSource: (sourceId, details) =>
      respond(() => {
        const source = found(sources(), sourceId);
        const list = versionsOf(sourceId);
        if (list.some((v) => v.publishedAt))
          throw new Error("A published source's details cannot be changed.");
        const version = editable(list[0].id);
        Object.assign(source, clean(sourceSchema.safeParse(details)));
        version.effectiveFrom = source.effectiveDate;
        revise(version, "Details edited");
        return source;
      }),
    uploadVersionFile: (versionId, file) =>
      respond(() => {
        const version = editable(versionId);
        const problem = officialFileError(file.name);
        if (problem) throw new Error(problem);
        found(sources(), version.sourceId).fileName = file.name;
        revise(version, "Official file uploaded");
      }),
    saveProvisions: (versionId, next) =>
      respond(() => {
        const version = editable(versionId);
        const problem = structureError(next);
        if (problem) throw new Error(problem);
        const kept = new Set(next.map((p) => p.id));
        if (
          drafts().some(
            (d) =>
              d.versionId === versionId &&
              d.citations.some((c) => !kept.has(c.provisionId)),
          )
        )
          throw new Error("A requirement still cites a section you removed.");
        // Only this version's rows are replaced.
        const rows = provisions();
        for (let i = rows.length - 1; i >= 0; i--) {
          if (rows[i].versionId === versionId) rows.splice(i, 1);
          else if (kept.has(rows[i].id))
            throw new Error("A section belongs to another version.");
        }
        rows.push(
          ...next.map((p, order) => ({
            ...p,
            versionId,
            order,
            updatedAt: today(),
          })),
        );
        revise(version, "Structure saved");
      }),
    saveRequirement: (versionId, requirementId, input) =>
      respond(() => {
        const version = editable(versionId);
        const value = clean(
          requirementSchema.safeParse({
            title: input.title,
            category: input.category,
            explanation: input.explanation,
            conditions: input.applicabilityRule.allOf,
            evidence: input.evidenceRules.map(({ id, ...rule }) => ({
              ...rule,
              ruleId: id,
            })),
            hasDate: input.dateRule !== null,
            daysAfter: String(input.dateRule?.daysAfter ?? ""),
            anchorFact: input.dateRule?.anchorFact ?? "",
            dateProvisionId: input.dateRule?.provisionId ?? "",
            provisionIds: input.provisionIds,
          }),
        );
        const source = found(sources(), version.sourceId);
        const cite = (provisionId: string): Citation => {
          const p = found(provisions(), provisionId);
          if (p.versionId !== versionId || p.kind !== "section")
            throw new Error("Cite sections of this version only.");
          return {
            sourceId: source.id,
            versionId,
            provisionId,
            label: `${source.title}, s. ${p.number}`,
          };
        };
        const existing = requirementId
          ? found(drafts(), requirementId)
          : undefined;
        if (existing && existing.versionId !== versionId)
          throw new NotFoundError();
        const draft: RequirementDraft = {
          ...(existing ?? {
            ...stamp("reqd"),
            code: "",
            stepOrder: null,
            basedOn: null,
          }),
          updatedAt: today(),
          versionId,
          status: "Draft",
          title: value.title,
          category: value.category,
          explanation: value.explanation,
          applicabilityRule: { allOf: value.conditions },
          evidenceRules: value.evidence.map(({ ruleId, ...rule }) => ({
            id: ruleId || `evr-${crypto.randomUUID()}`,
            ...rule,
          })),
          citations: value.provisionIds.map(cite),
          dateRule: value.hasDate
            ? {
                daysAfter: Number(value.daysAfter),
                anchorFact: value.anchorFact,
                citation: cite(value.dateProvisionId),
              }
            : null,
        };
        if (existing) drafts().splice(drafts().indexOf(existing), 1, draft);
        else drafts().push(draft);
        revise(version, `Requirement saved: ${draft.title}`);
        return draft;
      }),
    deleteRequirement: (requirementId) =>
      respond(() => {
        const draft = found(drafts(), requirementId);
        const version = editable(draft.versionId);
        drafts().splice(drafts().indexOf(draft), 1);
        revise(version, `Requirement removed: ${draft.title}`);
      }),
    submitVersion: (versionId) =>
      respond(() => {
        const version = editable(versionId);
        const rows = provisions().filter((p) => p.versionId === versionId);
        const sections = rows.filter((p) => p.kind === "section");
        const problem =
          structureError(rows) ??
          (sections.length === 0
            ? "Add at least one section before submitting."
            : sections.some((p) => !p.text.trim())
              ? "Every section needs its official text."
              : null);
        if (problem) throw new Error(problem);
        version.status = "Submitted";
        version.submittedBy = user();
        logVersion(version, "Submitted");
        note(version, `Submitted for review (revision ${version.revision})`);
      }),
    withdrawVersion: (versionId) =>
      respond(() => {
        const version = found(versions(), versionId);
        if (version.status !== "Submitted")
          throw new Error("Only a submitted version can be withdrawn.");
        version.status = "Draft";
        version.submittedBy = null;
        logVersion(version, "Withdrawn");
        note(version, "Withdrawn by curator");
      }),
    newVersion: (sourceId) =>
      respond(() => {
        const list = versionsOf(sourceId);
        const live = list.find((v) => v.status === "Published");
        if (!live) throw new Error("There is no published version to amend.");
        if (list.some(isOpenVersion))
          throw new Error("An unpublished version already exists.");
        const version = newVersionRow(sourceId, list[0].versionNo + 1);
        // Copies, so the published text never changes underneath owners.
        const ids = new Map<string, string>();
        const old = provisions().filter((p) => p.versionId === live.id);
        for (const p of old) ids.set(p.id, `prov-${crypto.randomUUID()}`);
        provisions().push(
          ...old.map((p) => ({
            ...structuredClone(p),
            id: ids.get(p.id)!,
            versionId: version.id,
            parentId: p.parentId ? ids.get(p.parentId)! : null,
          })),
        );
        const move = (c: Citation): Citation => ({
          ...c,
          versionId: version.id,
          provisionId: ids.get(c.provisionId) ?? c.provisionId,
        });
        for (const r of context.requirements()) {
          if (r.status !== "Published") continue;
          if (!r.citations.some((c) => ids.has(c.provisionId))) continue;
          drafts().push({
            ...structuredClone(r),
            ...stamp("reqd"),
            versionId: version.id,
            basedOn: r.id,
            status: "Draft",
            citations: r.citations
              .filter((c) => ids.has(c.provisionId))
              .map(move),
            dateRule: r.dateRule && {
              ...r.dateRule,
              citation: move(r.dateRule.citation),
            },
          });
        }
        note(version, `Started from version ${live.versionNo}`);
        return version.id;
      }),
    listRequirementOptions: () =>
      respond(
        () =>
          context
            .requirements()
            .filter((r) => r.status === "Published")
            .map(({ id, title }) => ({ id, title })),
        [],
      ),
    listTemplates: () => respond(templates, []),
    saveTemplate: (templateId, details, file) =>
      respond(() => {
        const value = clean(templateSchema.safeParse(details));
        const fileName =
          file?.name ??
          templates().find((t) => t.id === templateId)?.fileName ??
          "";
        const problem = templateFileError(fileName);
        if (problem) throw new Error(problem);
        found(sources(), value.sourceId);
        let template: DocumentTemplate;
        if (templateId) {
          template = found(templates(), templateId);
          if (!canEdit(template.status))
            throw new Error(`A ${template.status} template is locked.`);
        } else {
          template = {
            ...stamp("tpl"),
            ...value,
            fileName,
            versionNo: 1,
            versionDate: today(),
            status: "Draft",
            comment: null,
            replacesId: null,
          };
          templates().push(template);
        }
        Object.assign(template, value, {
          fileName,
          versionDate: today(),
          updatedAt: today(),
        });
        save();
        return template;
      }),
    newTemplateVersion: (templateId) =>
      respond(() => {
        const live = found(templates(), templateId);
        if (live.status !== "Published")
          throw new Error("Only a published template gets a new version.");
        if (
          templates().some(
            (t) => t.replacesId === live.id && t.status !== "Published",
          )
        )
          throw new Error("A new version of it already exists.");
        const next: DocumentTemplate = {
          ...structuredClone(live),
          ...stamp("tpl"),
          versionNo: live.versionNo + 1,
          versionDate: today(),
          status: "Draft",
          replacesId: live.id,
        };
        templates().push(next);
        save();
        return next;
      }),
    submitTemplate: (templateId) =>
      respond(() => {
        const template = found(templates(), templateId);
        if (!canEdit(template.status))
          throw new Error("Only a draft can be submitted.");
        template.status = "Submitted";
        template.submittedBy = user();
        logTemplate(template, "Submitted");
        save();
      }),
    withdrawTemplate: (templateId) =>
      respond(() => {
        const template = found(templates(), templateId);
        if (template.status !== "Submitted")
          throw new Error("Only a submitted template can be withdrawn.");
        template.status = "Draft";
        logTemplate(template, "Withdrawn");
        save();
      }),
    listReports: () =>
      respond(() => {
        const messages = context.messages();
        return context.feedback().flatMap((f) => {
          if (!f.issueType) return [];
          const at = messages.findIndex((m) => m.id === f.messageId);
          if (at < 0) return [];
          // No business, and none of the "From your records" facts.
          return [
            {
              id: f.id,
              createdAt: f.createdAt,
              question: messages[at - 1]?.content ?? "",
              answer: messages[at].content,
              citations: messages[at].citations,
              issueType: f.issueType,
              comment: f.comment,
              status: f.status,
            },
          ];
        });
      }, []),
    resolveReport: (reportId) =>
      respond(() => {
        found(context.feedback(), reportId).status = "resolved";
        context.saveFeedback();
      }),
  };
}
