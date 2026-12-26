import type { Prisma } from "../../generated/prisma/client.js";
import { isoDate } from "../common/dates.js";
import { statusText } from "../sources/source.views.js";

// The shape in the frontend's types/template.ts. Each row is one version, so
// "id" is the version's id.
export const templateParts = {
  template: {
    include: { versions: { select: { id: true, versionNo: true } } },
  },
  file: true,
  requirements: { select: { id: true } },
} satisfies Prisma.TemplateVersionInclude;

export type TemplateRow = Prisma.TemplateVersionGetPayload<{
  include: typeof templateParts;
}>;

export function templateView(row: TemplateRow) {
  const earlier = row.template.versions
    .filter((v) => v.versionNo < row.versionNo)
    .sort((a, b) => b.versionNo - a.versionNo);
  return {
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    createdBy: row.createdBy,
    isDemo: row.isDemo,
    title: row.title,
    businessTypes: row.businessTypes,
    sourceId: row.template.sourceId,
    requirementIds: row.requirements.map((r) => r.id),
    versionNo: row.versionNo,
    versionDate: isoDate(row.versionDate),
    fileName: row.file.originalName,
    status: statusText(row.status),
    comment: row.comment,
    submittedBy: row.submittedBy,
    replacesId: earlier[0]?.id ?? null,
  };
}

// What someone outside the review may see of a published one.
export const publicTemplateView = (row: TemplateRow) => ({
  ...templateView(row),
  createdBy: "",
  submittedBy: null,
  comment: null,
});
