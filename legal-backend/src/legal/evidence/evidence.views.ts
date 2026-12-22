import type { Prisma } from "../../generated/prisma/client.js";
import { isoDate } from "../common/dates.js";

// The shapes in the frontend's types/evidence.ts.
export const evidenceParts = {
  versions: { orderBy: { versionNo: "asc" }, include: { file: true } },
} satisfies Prisma.EvidenceInclude;

export type EvidenceRow = Prisma.EvidenceGetPayload<{
  include: typeof evidenceParts;
}>;

export async function evidenceViews(
  db: Prisma.TransactionClient,
  rows: EvidenceRow[],
) {
  const history = await db.historyEntry.findMany({
    where: {
      targetType: "evidence",
      targetId: { in: rows.map((r) => r.id) },
    },
    orderBy: { at: "asc" },
  });
  return rows.map(({ ruleKey, versions, ...row }) => ({
    ...row,
    ruleId: ruleKey,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    issueDate: row.issueDate ? isoDate(row.issueDate) : "",
    expiryDate: row.expiryDate && isoDate(row.expiryDate),
    versions: versions.map((v) => ({
      id: v.id,
      versionNo: v.versionNo,
      fileName: v.file.originalName,
      mimeType: v.file.mimeType,
      sizeBytes: v.file.sizeBytes,
      uploadedAt: v.createdAt.toISOString(),
    })),
    history: history
      .filter((h) => h.targetId === row.id)
      .map((h) => ({ id: h.id, at: h.at.toISOString(), text: h.text })),
  }));
}

export async function noteEvidence(
  db: Prisma.TransactionClient,
  evidence: { id: string; businessId: string },
  text: string,
) {
  await db.historyEntry.create({
    data: {
      targetType: "evidence",
      targetId: evidence.id,
      businessId: evidence.businessId,
      text,
      isDemo: true,
    },
  });
}

// Notes it on the requirement too. Evidence never changes the requirement's
// status (D3): only the owner confirms it.
export async function noteItem(
  db: Prisma.TransactionClient,
  evidence: { checklistItemId: string; businessId: string },
  text: string,
) {
  await db.historyEntry.create({
    data: {
      targetType: "checklist_item",
      targetId: evidence.checklistItemId,
      businessId: evidence.businessId,
      text,
      isDemo: true,
    },
  });
}
