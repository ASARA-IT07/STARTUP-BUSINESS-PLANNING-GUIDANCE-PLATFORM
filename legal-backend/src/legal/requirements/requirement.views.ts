import type { Prisma } from "../../generated/prisma/client.js";
import type { ApplicabilityRule } from "./applicability.js";

// A revision is what a requirement says in one source version. These shapes are
// the frontend's types/requirement.ts and types/curator.ts.
export const revisionParts = {
  requirement: true,
  evidenceRules: true,
  citations: { include: { provision: true } },
  version: { include: { source: true } },
} satisfies Prisma.RequirementRevisionInclude;

export type Revision = Prisma.RequirementRevisionGetPayload<{
  include: typeof revisionParts;
}>;

export function requirementView(revision: Revision, status: string) {
  const { requirement, version } = revision;
  const cite = (provisionId: string, number: string) => ({
    sourceId: version.sourceId,
    versionId: version.id,
    provisionId,
    label: `${version.source.title}, s. ${number}`,
  });
  const citations = revision.citations.map((c) =>
    cite(c.provisionId, c.provision.number),
  );
  const dated = citations.find(
    (c) => c.provisionId === revision.dateProvisionId,
  );
  return {
    id: requirement.id,
    createdAt: revision.createdAt.toISOString(),
    updatedAt: revision.updatedAt.toISOString(),
    createdBy: revision.createdBy,
    isDemo: revision.isDemo,
    code: requirement.code,
    title: revision.title,
    category: revision.category,
    explanation: revision.explanation,
    applicabilityRule:
      revision.applicabilityRule as unknown as ApplicabilityRule,
    evidenceRules: revision.evidenceRules.map((r) => ({
      id: r.ruleKey,
      description: r.description,
      required: r.required,
    })),
    dateRule:
      revision.dateDaysAfter && revision.dateAnchorFact && dated
        ? {
            daysAfter: revision.dateDaysAfter,
            anchorFact: revision.dateAnchorFact,
            citation: dated,
          }
        : null,
    citations,
    status,
    stepOrder: requirement.stepOrder,
  };
}

// The drafts inside some versions, as the Curator and Administrator see them.
export async function draftViews(
  db: Prisma.TransactionClient,
  versionIds: string[],
) {
  const revisions = await db.requirementRevision.findMany({
    where: { versionId: { in: versionIds } },
    include: revisionParts,
    orderBy: { createdAt: "asc" },
  });
  const published = await db.requirementRevision.findMany({
    where: {
      requirementId: { in: revisions.map((r) => r.requirementId) },
      version: { publishedAt: { not: null } },
    },
    select: { requirementId: true, versionId: true },
  });
  return revisions.map((revision) => ({
    ...requirementView(revision, "Draft"),
    // The draft's own id, used to edit or delete it.
    id: revision.id,
    versionId: revision.versionId,
    // The published requirement it will replace, if any.
    basedOn: published.some(
      (p) =>
        p.requirementId === revision.requirementId &&
        p.versionId !== revision.versionId,
    )
      ? revision.requirementId
      : null,
  }));
}
