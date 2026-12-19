import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { PrismaService } from "../../database/prisma.service.js";
import type { CurrentUser } from "../auth/current-user.js";
import { reviseVersion } from "../sources/version-change.js";
import type { RequirementInput } from "./requirement.schemas.js";
import { draftViews } from "./requirement.views.js";

@Injectable()
export class CuratorRequirementsService {
  constructor(private readonly db: PrismaService) {}

  // Without a revisionId this adds a requirement to the draft version.
  save(
    user: CurrentUser,
    versionId: string,
    revisionId: string | null,
    input: RequirementInput,
  ) {
    return this.db.$transaction(async (tx) => {
      // First: refuses a locked version and blocks a submit while we work.
      await reviseVersion(tx, versionId, `Requirement saved: ${input.title}`);
      const cited = await tx.provision.findMany({
        where: {
          id: { in: input.provisionIds },
          versionId,
          kind: "section",
        },
        include: { version: { include: { source: true } } },
      });
      if (cited.length !== new Set(input.provisionIds).size)
        throw new BadRequestException("Cite sections of this version only.");

      const existing = revisionId
        ? await tx.requirementRevision.findFirst({
            where: { id: revisionId, versionId },
            include: { evidenceRules: true },
          })
        : null;
      if (revisionId && !existing) throw new NotFoundException();

      // A known evidence rule keeps its id, so evidence stays linked to it.
      const known = new Set(existing?.evidenceRules.map((r) => r.ruleKey));
      const rules = input.evidenceRules.map((rule) => ({
        ruleKey: rule.id && known.has(rule.id) ? rule.id : randomUUID(),
        description: rule.description,
        required: rule.required,
      }));
      if (new Set(rules.map((r) => r.ruleKey)).size !== rules.length)
        throw new BadRequestException("Two evidence rules have the same id.");

      const label = (provisionId: string) => {
        const p = cited.find((c) => c.id === provisionId)!;
        return `${p.version.source.title}, s. ${p.number}`;
      };
      const content = {
        title: input.title,
        category: input.category,
        explanation: input.explanation,
        applicabilityRule: input.applicabilityRule,
        dateDaysAfter: input.dateRule?.daysAfter ?? null,
        dateAnchorFact: input.dateRule?.anchorFact ?? null,
        dateProvisionId: input.dateRule?.provisionId ?? null,
        dateLabel: input.dateRule ? label(input.dateRule.provisionId) : null,
      };
      const links = {
        evidenceRules: { create: rules },
        citations: {
          create: cited.map((p) => ({ provisionId: p.id, label: label(p.id) })),
        },
      };
      // Demo content only for now (D12).
      const made = { createdBy: user.userId, isDemo: true };
      let id = existing?.id;
      if (id) {
        await tx.evidenceRule.deleteMany({ where: { revisionId: id } });
        await tx.requirementCitation.deleteMany({ where: { revisionId: id } });
        await tx.requirementRevision.update({
          where: { id },
          data: { ...content, ...links },
        });
      } else {
        const requirement = await tx.legalRequirement.create({
          data: { ...made, code: `REQ-${randomUUID().toUpperCase()}` },
        });
        const revision = await tx.requirementRevision.create({
          data: {
            ...made,
            ...content,
            ...links,
            requirementId: requirement.id,
            versionId,
          },
        });
        id = revision.id;
      }
      const drafts = await draftViews(tx, [versionId]);
      return drafts.find((d) => d.id === id)!;
    });
  }

  async remove(revisionId: string) {
    await this.db.$transaction(async (tx) => {
      const revision = await tx.requirementRevision.findUnique({
        where: { id: revisionId },
      });
      if (!revision) throw new NotFoundException();
      const { versionId, requirementId, title } = revision;
      await reviseVersion(tx, versionId, `Requirement removed: ${title}`);
      await tx.requirementRevision.delete({ where: { id: revisionId } });
      // One that was never anywhere else leaves nothing behind.
      const left = await tx.requirementRevision.count({
        where: { requirementId },
      });
      if (!left)
        await tx.legalRequirement.delete({ where: { id: requirementId } });
    });
  }

  // Published requirements a template can help with. No business data.
  async options() {
    const rows = await this.db.requirementRevision.findMany({
      where: {
        version: { status: "Published" },
        requirement: { retiredAt: null },
      },
      orderBy: { title: "asc" },
    });
    return rows.map((r) => ({ id: r.requirementId, title: r.title }));
  }
}
