import { needsEvidence } from "@/features/checklist/summary";
import { latestVersion, uncovered } from "@/features/evidence/rules";
import { NotFoundError } from "@/services/errors";
import type { Log } from "@/services/mock/audit-store";
import { respond } from "@/services/mock/scenario";
import type { ReviewService } from "@/services/review.service";
import type { RequirementDraft } from "@/types/curator";
import type { Evidence } from "@/types/evidence";
import type { AuditEntry } from "@/types/review";
import type { ChecklistEntry, ChecklistItem } from "@/types/requirement";
import type { LegalSource, Provision, SourceVersion } from "@/types/source";
import type { DocumentTemplate } from "@/types/template";

interface Context {
  sources: () => LegalSource[];
  versions: () => SourceVersion[];
  provisions: () => Provision[];
  drafts: () => RequirementDraft[];
  templates: () => DocumentTemplate[];
  evidence: () => Evidence[];
  entry: (businessId: string, requirementId: string) => ChecklistEntry;
  items: () => ChecklistItem[];
  businessName: (businessId: string) => string;
  getFile: (
    businessId: string,
    evidenceId: string,
    versionId: string,
  ) => Promise<Blob | null>;
  audit: () => AuditEntry[];
  log: Log;
  user: () => string;
  today: () => string;
  reviewOn: () => boolean;
  // Saves the legal content after a decision.
  save: () => void;
  saveEvidence: (item?: ChecklistItem) => void;
  // Brings requirements and checklists in line with what is now published.
  applyPublication: (version: SourceVersion) => void;
}

const WAITING = ["Submitted", "Under review"];

// The stand-in has no sign-in, so the pages check the reviewer roles.
// The real backend must check them, and every rule here, on each call.
export function createMockReview(context: Context): ReviewService {
  const { sources, versions, provisions, templates, user, today, log } =
    context;
  const found = <T extends { id: string }>(rows: T[], id: string) => {
    const row = rows.find((r) => r.id === id);
    if (!row) throw new NotFoundError();
    return row;
  };
  const sourceOf = (version: SourceVersion) =>
    found(sources(), version.sourceId);
  const label = (version: SourceVersion) =>
    `${sourceOf(version).title}, version ${version.versionNo}`;
  const queued = (version: SourceVersion) => ({
    source: sourceOf(version),
    version,
    own: version.submittedBy === user(),
  });
  const notOwn = (submittedBy: string | null | undefined) => {
    if (submittedBy === user())
      throw new Error("You submitted this, so someone else must review it.");
  };
  const required = (text: string, what: string) => {
    if (!text.trim()) throw new Error(`${what} is required.`);
    return text.trim().slice(0, 1000);
  };
  const version = (id: string, ...allowed: SourceVersion["status"][]) => {
    const row = found(versions(), id);
    notOwn(row.submittedBy);
    if (!allowed.includes(row.status))
      throw new Error(`This version is ${row.status}.`);
    return row;
  };
  const decide = (row: SourceVersion, action: string, text = action) => {
    row.updatedAt = today();
    row.history.push({ id: crypto.randomUUID(), at: today(), text });
    log("REVIEWER", action, "source_version", row.id, label(row));
    context.save();
  };

  const submittedTemplate = (id: string) => {
    const template = found(templates(), id);
    notOwn(template.submittedBy);
    if (template.status !== "Submitted")
      throw new Error(`This template is ${template.status}.`);
    return template;
  };
  const decideTemplate = (template: DocumentTemplate, action: string) => {
    log(
      "REVIEWER",
      action,
      "template",
      template.id,
      `${template.title}, version ${template.versionNo}`,
    );
    context.save();
  };

  const templatesIn = (status: DocumentTemplate["status"]) =>
    templates()
      .filter((t) => t.status === status)
      .map((template) => ({
        template,
        own: template.submittedBy === user(),
      }));

  // A reviewer only ever reaches evidence the owner has submitted.
  const reviewable = (id: string) => {
    if (!context.reviewOn())
      throw new Error("Evidence review is not switched on.");
    const row = found(context.evidence(), id);
    if (!WAITING.includes(row.status)) throw new NotFoundError();
    notOwn(row.submittedBy);
    return row;
  };
  const item = (row: Evidence) => found(context.items(), row.checklistItemId);
  const entryOf = (row: Evidence) =>
    context.entry(row.businessId, item(row).requirementId);
  const describe = (row: Evidence) => ({
    evidence: row,
    businessName: context.businessName(row.businessId),
    requirementTitle: entryOf(row).requirement.title,
    own: row.submittedBy === user(),
  });
  const logEvidence = (row: Evidence, action: string) =>
    log(
      "COMPLIANCE_REVIEWER",
      action,
      "evidence",
      row.id,
      row.title,
      row.businessId,
    );
  const note = (row: Evidence, text: string) => {
    row.updatedAt = today();
    row.history.push({ id: crypto.randomUUID(), at: today(), text });
  };
  const noteItem = (target: ChecklistItem, text: string) =>
    target.history.push({ id: crypto.randomUUID(), at: today(), text });

  return {
    listSourceQueue: () =>
      respond(
        () => ({
          waiting: versions()
            .filter((v) =>
              ["Submitted", "In review", "Approved"].includes(v.status),
            )
            .map(queued),
          published: versions()
            .filter((v) => v.status === "Published")
            .map(queued),
          templates: templatesIn("Submitted"),
          publishedTemplates: templatesIn("Published"),
        }),
        { waiting: [], published: [], templates: [], publishedTemplates: [] },
      ),
    getVersionReview: (versionId) =>
      respond(() => {
        const row = found(versions(), versionId);
        // Drafts are never visible to a reviewer.
        if (row.status === "Draft") throw new NotFoundError();
        const live = versions().find(
          (v) =>
            v.sourceId === row.sourceId &&
            v.status === "Published" &&
            v.id !== row.id,
        );
        const of = (id: string) =>
          provisions()
            .filter((p) => p.versionId === id)
            .sort((a, b) => a.order - b.order);
        return {
          ...queued(row),
          provisions: of(row.id),
          requirements: context.drafts().filter((d) => d.versionId === row.id),
          live: live ? { version: live, provisions: of(live.id) } : null,
        };
      }),
    startReview: (versionId) =>
      respond(() => {
        const row = found(versions(), versionId);
        if (row.status !== "Submitted" || row.submittedBy === user()) return;
        row.status = "In review";
        decide(row, "Review started");
      }),
    approveVersion: (versionId) =>
      respond(() => {
        const row = version(versionId, "In review");
        row.status = "Approved";
        row.reviewedBy = user();
        row.comment = null;
        decide(row, "Approved");
      }),
    returnVersion: (versionId, comment) =>
      respond(() => {
        const row = version(versionId, "In review", "Approved");
        row.comment = required(comment, "A comment");
        row.status = "Returned";
        row.reviewedBy = user();
        decide(row, "Returned", `Returned: ${row.comment}`);
      }),
    publishVersion: (versionId, { effectiveFrom, previous }) =>
      respond(() => {
        const row = version(versionId, "Approved");
        if (!effectiveFrom) throw new Error("Give the effective-from date.");
        if (effectiveFrom > today())
          throw new Error("The effective-from date cannot be in the future.");
        for (const old of versions()) {
          if (old.sourceId === row.sourceId && old.status === "Published") {
            old.status = previous;
            decide(old, previous);
          }
        }
        row.status = "Published";
        row.effectiveFrom = effectiveFrom;
        row.publishedAt = today();
        sourceOf(row).lastReviewedAt = today();
        context.applyPublication(row);
        decide(row, "Published");
      }),
    archiveVersion: (versionId, reason) =>
      respond(() => {
        const row = found(versions(), versionId);
        notOwn(row.submittedBy);
        if (row.status !== "Published")
          throw new Error("Only a published version can be archived.");
        row.comment = required(reason, "A reason");
        row.status = "Archived";
        context.applyPublication(row);
        decide(row, "Archived", `Archived: ${row.comment}`);
      }),
    approveTemplate: (templateId) =>
      respond(() => {
        const template = submittedTemplate(templateId);
        const old = templates().find((t) => t.id === template.replacesId);
        if (old?.status === "Published") old.status = "Superseded";
        template.status = "Published";
        template.comment = null;
        decideTemplate(template, "Published");
      }),
    returnTemplate: (templateId, comment) =>
      respond(() => {
        const template = submittedTemplate(templateId);
        template.comment = required(comment, "A comment");
        template.status = "Returned";
        decideTemplate(template, "Returned");
      }),
    archiveTemplate: (templateId, reason) =>
      respond(() => {
        const template = found(templates(), templateId);
        notOwn(template.submittedBy);
        if (template.status !== "Published")
          throw new Error("Only a published template can be archived.");
        template.comment = required(reason, "A reason");
        template.status = "Archived";
        decideTemplate(template, "Archived");
      }),
    listEvidenceQueue: () =>
      respond(
        () =>
          context.reviewOn()
            ? context
                .evidence()
                .filter((e) => WAITING.includes(e.status))
                .map(describe)
            : [],
        [],
      ),
    openEvidence: (evidenceId) =>
      respond(() => {
        const row = reviewable(evidenceId);
        if (row.status === "Submitted") {
          row.status = "Under review";
          note(row, "Opened by a reviewer");
          context.saveEvidence();
        }
        logEvidence(row, "Viewed");
        return {
          ...describe(row),
          rules: entryOf(row).requirement.evidenceRules,
        };
      }),
    // The demo keeps file names only.
    getVersionFile: async () => null,
    getTemplateFile: async () => null,
    getEvidenceFile: async (evidenceId, versionId) => {
      const row = reviewable(evidenceId);
      return context.getFile(row.businessId, row.id, versionId);
    },
    acceptEvidence: (evidenceId) =>
      respond(() => {
        const row = reviewable(evidenceId);
        row.status = "Accepted";
        note(row, "Accepted by Nova reviewer");
        logEvidence(row, "Accepted");
        const target = item(row);
        const entry = entryOf(row);
        noteItem(target, `Evidence accepted: ${row.title}`);
        const all = context
          .evidence()
          .filter((e) => e.checklistItemId === target.id);
        const missing = uncovered(entry.requirement.evidenceRules, all);
        const blocked = all.some((e) =>
          [...WAITING, "Returned"].includes(e.status),
        );
        if (needsEvidence(entry) && !missing.length && !blocked) {
          target.status = "Completed";
          target.completedAt = today();
          target.guidanceUpdated = false;
          log(
            "COMPLIANCE_REVIEWER",
            "Completed by accepted evidence",
            "requirement",
            entry.requirement.id,
            entry.requirement.title,
            row.businessId,
          );
        }
        context.saveEvidence(target);
      }),
    returnEvidence: (evidenceId, comment) =>
      respond(() => {
        const row = reviewable(evidenceId);
        const text = required(comment, "A comment");
        row.status = "Returned";
        latestVersion(row).reviewComment = text;
        note(row, `Returned: ${text}`);
        logEvidence(row, "Returned");
        const target = item(row);
        if (target.status !== "Completed") target.status = "Needs attention";
        noteItem(target, `Evidence returned: ${row.title}`);
        context.saveEvidence(target);
      }),
    listAudit: () => respond(() => [...context.audit()].reverse(), []),
  };
}
