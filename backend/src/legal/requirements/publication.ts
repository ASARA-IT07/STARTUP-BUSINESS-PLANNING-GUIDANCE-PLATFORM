import type { Prisma } from "../../generated/prisma/client.js";
import { revisionParts, type Revision } from "./requirement.views.js";

// What publishing or archiving a version does to requirements and existing
// checklist items. New items and applicability are handled when an owner opens
// their checklist, because Legal cannot list every business.
type Tx = Prisma.TransactionClient;

// What an owner relies on: the cited wording and the evidence asked for.
const meaning = (revision: Revision) =>
  JSON.stringify([
    revision.citations
      .map((c) => `${c.provision.heading}\n${c.provision.text}`)
      .sort(),
    revision.evidenceRules
      .map((r) => `${r.ruleKey} ${r.required} ${r.description}`)
      .sort(),
  ]);

const revisionsOf = (tx: Tx, versionId: string) =>
  tx.requirementRevision.findMany({
    where: { versionId },
    include: revisionParts,
  });

const retire = (tx: Tx, ids: string[]) =>
  tx.legalRequirement.updateMany({
    where: { id: { in: ids } },
    data: { retiredAt: new Date() },
  });

export async function applyPublication(
  tx: Tx,
  versionId: string,
  replacedVersionId: string | null,
) {
  const next = await revisionsOf(tx, versionId);
  for (const revision of next) {
    const { requirementId } = revision;
    await tx.legalRequirement.update({
      where: { id: requirementId },
      data: { retiredAt: null },
    });
    const before = await tx.requirementRevision.findFirst({
      where: {
        requirementId,
        versionId: { not: versionId },
        version: { publishedAt: { not: null } },
      },
      orderBy: { version: { versionNo: "desc" } },
      include: revisionParts,
    });
    if (!before || meaning(before) === meaning(revision)) continue;
    const items = await tx.checklistItem.findMany({
      where: { requirementId },
      select: { id: true, businessId: true },
    });
    await tx.checklistItem.updateMany({
      where: { requirementId },
      data: { guidanceUpdated: true },
    });
    await tx.historyEntry.createMany({
      data: items.map((item) => ({
        targetType: "checklist_item" as const,
        targetId: item.id,
        businessId: item.businessId,
        text: "Guidance updated by a new version",
        isDemo: true,
      })),
    });
  }
  if (!replacedVersionId) return;
  const kept = new Set(next.map((r) => r.requirementId));
  const old = await revisionsOf(tx, replacedVersionId);
  await retire(
    tx,
    old.map((r) => r.requirementId).filter((id) => !kept.has(id)),
  );
}

export async function applyArchive(tx: Tx, versionId: string) {
  const rows = await revisionsOf(tx, versionId);
  await retire(
    tx,
    rows.map((r) => r.requirementId),
  );
}

// An amendment starts with the same requirements, citing the copied sections.
export async function copyRequirements(
  tx: Tx,
  from: string,
  to: string,
  provisionIds: Map<string, string>,
  createdBy: string,
) {
  const rows = await revisionsOf(tx, from);
  for (const row of rows.filter((r) => !r.requirement.retiredAt)) {
    await tx.requirementRevision.create({
      data: {
        createdBy,
        isDemo: true,
        requirementId: row.requirementId,
        versionId: to,
        title: row.title,
        category: row.category,
        explanation: row.explanation,
        applicabilityRule: row.applicabilityRule as Prisma.InputJsonValue,
        dateDaysAfter: row.dateDaysAfter,
        dateAnchorFact: row.dateAnchorFact,
        dateProvisionId:
          row.dateProvisionId && provisionIds.get(row.dateProvisionId),
        dateLabel: row.dateLabel,
        evidenceRules: {
          create: row.evidenceRules.map((r) => ({
            ruleKey: r.ruleKey,
            description: r.description,
            required: r.required,
          })),
        },
        citations: {
          create: row.citations.map((c) => ({
            provisionId: provisionIds.get(c.provisionId)!,
            label: c.label,
          })),
        },
      },
    });
  }
}
