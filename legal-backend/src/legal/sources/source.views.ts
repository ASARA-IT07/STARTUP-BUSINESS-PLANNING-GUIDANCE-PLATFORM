import type {
  LegalSource,
  Prisma,
  Provision,
  SourceVersion,
} from "../../generated/prisma/client.js";
import { isoDate } from "../common/dates.js";

// Turns database rows into the shapes in the frontend's types/source.ts.
type Db = Prisma.TransactionClient;

const stamps = (row: { createdAt: Date; updatedAt: Date }) => ({
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

export const statusText = (status: string) => status.replaceAll("_", " ");

// fileName is the official PDF of the given versions, or of the newest one.
export async function sourceViews(
  db: Db,
  rows: LegalSource[],
  versionIds?: string[],
) {
  const versions = await db.sourceVersion.findMany({
    where: versionIds
      ? { id: { in: versionIds } }
      : { sourceId: { in: rows.map((r) => r.id) } },
    orderBy: { versionNo: "desc" },
    select: { sourceId: true, file: { select: { originalName: true } } },
  });
  return rows.map((row) => ({
    ...row,
    ...stamps(row),
    enactmentDate: row.enactmentDate ? isoDate(row.enactmentDate) : "",
    effectiveDate: isoDate(row.effectiveDate),
    lastReviewedAt: row.lastReviewedAt && isoDate(row.lastReviewedAt),
    fileName:
      versions.find((v) => v.sourceId === row.id)?.file?.originalName ?? null,
  }));
}

export async function sourceView(db: Db, row: LegalSource, versionId?: string) {
  const ids = versionId ? [versionId] : undefined;
  return (await sourceViews(db, [row], ids))[0];
}

export async function versionViews(db: Db, rows: SourceVersion[]) {
  const history = await db.historyEntry.findMany({
    where: {
      targetType: "source_version",
      targetId: { in: rows.map((r) => r.id) },
    },
    orderBy: { at: "asc" },
  });
  return rows.map((row) => ({
    id: row.id,
    ...stamps(row),
    createdBy: row.createdBy,
    isDemo: row.isDemo,
    sourceId: row.sourceId,
    versionNo: row.versionNo,
    status: statusText(row.status),
    effectiveFrom: isoDate(row.effectiveFrom),
    submittedBy: row.submittedBy,
    reviewedBy: row.reviewedBy,
    publishedAt: row.publishedAt && row.publishedAt.toISOString(),
    comment: row.comment,
    revision: row.revision,
    // Published, but not yet searchable by the assistant (W6.6).
    searchPending: row.searchPending,
    history: history
      .filter((h) => h.targetId === row.id)
      .map((h) => ({ id: h.id, at: h.at.toISOString(), text: h.text })),
  }));
}

export const provisionView = (row: Provision) => ({ ...row, ...stamps(row) });

export async function provisionViews(db: Db, versionIds: string[]) {
  const rows = await db.provision.findMany({
    where: { versionId: { in: versionIds } },
    orderBy: { order: "asc" },
  });
  return rows.map(provisionView);
}

export async function addHistory(db: Db, versionId: string, text: string) {
  await db.historyEntry.create({
    data: {
      targetType: "source_version",
      targetId: versionId,
      text,
      isDemo: true,
    },
  });
}
