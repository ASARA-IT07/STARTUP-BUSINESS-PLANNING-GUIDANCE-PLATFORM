import { isApplicable } from "@/legal/features/checklist/summary";
import { detailsSchema, fileError } from "@/legal/features/evidence/rules";
import { NotFoundError } from "@/legal/services/errors";
import type { EvidenceService } from "@/legal/services/evidence.service";
import type { Log } from "@/legal/services/mock/audit-store";
import { save } from "@/legal/services/mock/checklist-store";
import { saveEvidence } from "@/legal/services/mock/evidence-store";
import { respond } from "@/legal/services/mock/scenario";
import type { Evidence, EvidenceDetails } from "@/legal/types/evidence";
import type { ChecklistEntry, ChecklistItem } from "@/legal/types/requirement";

interface Context {
  rows: () => Evidence[];
  items: () => ChecklistItem[];
  entry: (businessId: string, requirementId: string) => ChecklistEntry;
  today: () => string;
  log: Log;
}

// The rules the real backend must also enforce. Nothing here completes a requirement.
export function createMockEvidence({
  rows,
  items,
  entry,
  today,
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
  // Notes the change on the requirement's history. Evidence never moves its
  // status (D3): only the owner confirms it.
  const noteOnItem = (evidence: Evidence, text: string) => {
    const item = items().find((i) => i.id === evidence.checklistItemId);
    if (!item) return;
    item.history.push({ id: crypto.randomUUID(), at: today(), text });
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
    });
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
        const evidence = find(businessId, id);
        const item = items().find((i) => i.id === evidence.checklistItemId)!;
        const next = clean(details);
        checkRule(entry(businessId, item.requirementId), next.ruleId);
        Object.assign(evidence, next);
        record(evidence, "Details edited");
        return evidence;
      }),
    replaceFile: (businessId, id, file) =>
      respond(() => {
        const evidence = find(businessId, id);
        addVersion(evidence, file);
        record(evidence, `File replaced with ${file.name}`);
        return evidence;
      }),
    deleteEvidence: (businessId, id) =>
      respond(() => {
        const evidence = find(businessId, id);
        noteOnItem(evidence, `Evidence deleted: ${evidence.title}`);
        for (const version of evidence.versions) files.delete(version.id);
        rows().splice(rows().indexOf(evidence), 1);
        log("OWNER", "Deleted", "evidence", id, evidence.title, businessId);
        saveEvidence(rows());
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
