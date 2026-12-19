import { isApplicable } from "@/features/checklist/summary";
import {
  canChange,
  canDelete,
  detailsSchema,
  fileError,
  latestVersion,
} from "@/features/evidence/rules";
import { NotFoundError } from "@/services/errors";
import type { EvidenceService } from "@/services/evidence.service";
import type { Log } from "@/services/mock/audit-store";
import { save } from "@/services/mock/checklist-store";
import { saveEvidence } from "@/services/mock/evidence-store";
import { respond } from "@/services/mock/scenario";
import type { Evidence, EvidenceDetails } from "@/types/evidence";
import type { ChecklistEntry, ChecklistItem } from "@/types/requirement";
import type { ChecklistStatus } from "@/types/status";

interface Context {
  rows: () => Evidence[];
  items: () => ChecklistItem[];
  entry: (businessId: string, requirementId: string) => ChecklistEntry;
  today: () => string;
  reviewOn: () => boolean;
  user: () => string;
  log: Log;
}

// The rules the real backend must also enforce. Nothing here completes a requirement.
export function createMockEvidence({
  rows,
  items,
  entry,
  today,
  reviewOn,
  user,
  log,
}: Context): EvidenceService {
  const files = new Map<string, Blob>();

  const find = (businessId: string, id: string) => {
    const found = rows().find(
      (e) => e.id === id && e.businessId === businessId,
    );
    if (!found) throw new NotFoundError();
    return found;
  };
  const record = (evidence: Evidence, text: string) => {
    evidence.updatedAt = today();
    evidence.history.push({ id: crypto.randomUUID(), at: today(), text });
    saveEvidence(rows());
    const { id, title, businessId } = evidence;
    log("OWNER", text, "evidence", id, title, businessId);
  };
  // Notes the change on the requirement's history too, and may move its status.
  const noteOnItem = (
    evidence: Evidence,
    text: string,
    status?: ChecklistStatus,
  ) => {
    const item = items().find((i) => i.id === evidence.checklistItemId);
    if (!item) return;
    item.history.push({ id: crypto.randomUUID(), at: today(), text });
    if (status && item.status !== "Completed") item.status = status;
    save(item);
  };
  const clean = (details: EvidenceDetails): EvidenceDetails => {
    const parsed = detailsSchema.safeParse({
      ...details,
      expiryDate: details.expiryDate ?? "",
    });
    if (!parsed.success) throw new Error(parsed.error.issues[0].message);
    return { ...parsed.data, expiryDate: parsed.data.expiryDate || null };
  };
  const checkRule = ({ requirement }: ChecklistEntry, ruleId: string) => {
    if (!requirement.evidenceRules.some((r) => r.id === ruleId))
      throw new Error("Choose one of this requirement's evidence rules.");
  };
  const addVersion = (evidence: Evidence, file: File) => {
    const problem = fileError(file);
    if (problem) throw new Error(problem);
    const id = crypto.randomUUID();
    files.set(id, file);
    evidence.versions.push({
      id,
      versionNo: evidence.versions.length + 1,
      fileName: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      uploadedAt: today(),
      submittedAt: null,
      reviewComment: null,
    });
  };
  const changeable = (evidence: Evidence) => {
    if (!canChange(evidence))
      throw new Error(`${evidence.status} evidence cannot be changed.`);
    return evidence;
  };
  const needsReview = () => {
    if (!reviewOn()) throw new Error("Evidence review is not switched on.");
  };

  return {
    listEvidence: (businessId) =>
      respond(() => rows().filter((e) => e.businessId === businessId), []),
    getEvidence: (businessId, id) => respond(() => find(businessId, id)),
    createEvidence: (businessId, requirementId, details, file) =>
      respond(() => {
        const found = entry(businessId, requirementId);
        if (!isApplicable(found) || !found.requirement.evidenceRules.length)
          throw new Error("This requirement does not take evidence.");
        checkRule(found, details.ruleId);
        const evidence: Evidence = {
          ...clean(details),
          id: `evd-${crypto.randomUUID()}`,
          businessId,
          checklistItemId: found.item.id,
          createdAt: today(),
          updatedAt: today(),
          createdBy: "demo-user",
          isDemo: true,
          status: "Draft",
          versions: [],
          history: [],
        };
        addVersion(evidence, file);
        rows().push(evidence);
        record(evidence, `Uploaded ${file.name}`);
        return evidence;
      }),
    updateEvidence: (businessId, id, details) =>
      respond(() => {
        const evidence = changeable(find(businessId, id));
        const item = items().find((i) => i.id === evidence.checklistItemId)!;
        const next = clean(details);
        checkRule(entry(businessId, item.requirementId), next.ruleId);
        Object.assign(evidence, next);
        record(evidence, "Details edited");
        return evidence;
      }),
    replaceFile: (businessId, id, file) =>
      respond(() => {
        const evidence = changeable(find(businessId, id));
        addVersion(evidence, file);
        evidence.status = "Draft";
        record(evidence, `File replaced with ${file.name}`);
        return evidence;
      }),
    deleteEvidence: (businessId, id) =>
      respond(() => {
        const evidence = find(businessId, id);
        if (!canDelete(evidence))
          throw new Error("Submitted evidence cannot be deleted.");
        noteOnItem(evidence, `Evidence deleted: ${evidence.title}`);
        for (const version of evidence.versions) files.delete(version.id);
        rows().splice(rows().indexOf(evidence), 1);
        log("OWNER", "Deleted", "evidence", id, evidence.title, businessId);
        saveEvidence(rows());
      }),
    submitEvidence: (businessId, id) =>
      respond(() => {
        needsReview();
        const evidence = find(businessId, id);
        if (evidence.status !== "Draft")
          throw new Error("Only a draft can be submitted.");
        evidence.status = "Submitted";
        evidence.submittedBy = user();
        latestVersion(evidence).submittedAt = today();
        record(evidence, "Submitted for review");
        noteOnItem(
          evidence,
          `Evidence submitted: ${evidence.title}`,
          "Under review",
        );
        return evidence;
      }),
    withdrawEvidence: (businessId, id) =>
      respond(() => {
        needsReview();
        const evidence = find(businessId, id);
        if (evidence.status !== "Submitted")
          throw new Error("Only submitted evidence can be withdrawn.");
        evidence.status = "Draft";
        // Withdrawn before review, so it counts as never submitted.
        latestVersion(evidence).submittedAt = null;
        record(evidence, "Withdrawn by owner");
        const stillWaiting = rows().some(
          (e) =>
            e.checklistItemId === evidence.checklistItemId &&
            (e.status === "Submitted" || e.status === "Under review"),
        );
        noteOnItem(
          evidence,
          `Evidence withdrawn: ${evidence.title}`,
          stillWaiting ? undefined : "Evidence required",
        );
        return evidence;
      }),
    getFile: (businessId, id, versionId) =>
      respond(() => {
        const found = find(businessId, id).versions.some(
          (v) => v.id === versionId,
        );
        if (!found) throw new NotFoundError();
        return files.get(versionId) ?? null;
      }),
  };
}
