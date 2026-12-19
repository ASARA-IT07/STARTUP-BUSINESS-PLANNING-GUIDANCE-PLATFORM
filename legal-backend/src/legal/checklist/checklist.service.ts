import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ENV } from "../../config/config.module.js";
import type { Env } from "../../config/env.js";
import { PrismaService } from "../../database/prisma.service.js";
import type {
  ChecklistItem,
  ChecklistStatus,
  Prisma,
} from "../../generated/prisma/client.js";
import { AuditService } from "../audit/audit.service.js";
import type { CurrentUser } from "../auth/current-user.js";
import {
  BusinessContext,
  type BusinessSummary,
} from "../business/business-context.js";
import { applicability, businessFacts } from "../requirements/applicability.js";
import {
  requirementView,
  revisionParts,
  type Revision,
} from "../requirements/requirement.views.js";
import { statusText } from "../sources/source.views.js";

type Tx = Prisma.TransactionClient;

const CHANGED = {
  applies: "Now applies to your business",
  unknown: "We can no longer tell whether it applies",
  not_applicable: "No longer applies to your business",
};

// What is published now.
const published = (tx: Tx) =>
  tx.requirementRevision.findMany({
    where: {
      version: { status: "Published" },
      requirement: { retiredAt: null },
    },
    include: revisionParts,
    orderBy: [{ requirement: { stepOrder: "asc" } }, { title: "asc" }],
  });

const note = (tx: Tx, item: ChecklistItem, text: string) =>
  tx.historyEntry.create({
    data: {
      targetType: "checklist_item",
      targetId: item.id,
      businessId: item.businessId,
      text,
      isDemo: true,
    },
  });

@Injectable()
export class ChecklistService {
  constructor(
    private readonly db: PrismaService,
    private readonly audit: AuditService,
    private readonly businesses: BusinessContext,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async list(user: CurrentUser, businessId: string) {
    const business = await this.business(user, businessId);
    return this.db.$transaction(async (tx) => {
      const revisions = await published(tx);
      await this.sync(tx, user, business, revisions);
      const items = await tx.checklistItem.findMany({
        where: {
          businessId,
          requirementId: { in: revisions.map((r) => r.requirementId) },
        },
      });
      const views = await this.itemViews(tx, items);
      return revisions.flatMap((revision) => {
        const item = views.find(
          (i) => i.requirementId === revision.requirementId,
        );
        return item
          ? [{ item, requirement: requirementView(revision, "Published") }]
          : [];
      });
    });
  }

  async get(user: CurrentUser, businessId: string, requirementId: string) {
    const business = await this.business(user, businessId);
    return this.db.$transaction(async (tx) => {
      await this.sync(tx, user, business, await published(tx));
      return this.entry(tx, businessId, requirementId);
    });
  }

  // Confirming and reopening. Uploading evidence never does this (D3).
  async setCompletion(
    user: CurrentUser,
    businessId: string,
    requirementId: string,
    complete: boolean,
  ) {
    const business = await this.business(user, businessId);
    return this.db.$transaction(async (tx) => {
      await this.sync(tx, user, business, await published(tx));
      const { item, requirement } = await this.entry(
        tx,
        businessId,
        requirementId,
      );
      if (
        this.env.EVIDENCE_REVIEW === "on" &&
        requirement.evidenceRules.some((r) => r.required)
      )
        throw new ConflictException(
          "This requirement is completed when its evidence is accepted.",
        );
      if (
        requirement.status !== "Published" ||
        item.applicability !== "applies" ||
        item.status === "Not applicable"
      )
        throw new ConflictException(
          "This requirement does not currently apply.",
        );
      if ((item.status === "Completed") === complete)
        throw new ConflictException(
          complete ? "It is already completed." : "It is not completed.",
        );

      const status: ChecklistStatus = complete ? "Completed" : "Not_started";
      // Only if nothing changed it since we read it.
      const { count } = await tx.checklistItem.updateMany({
        where: {
          id: item.id,
          businessId,
          status: complete ? { not: "Completed" } : "Completed",
        },
        data: {
          status,
          completedAt: complete ? new Date() : null,
          guidanceUpdated: false,
        },
      });
      if (!count) throw new ConflictException("Try again: it just changed.");
      const action = complete ? "Confirmed complete" : "Reopened";
      await note(
        tx,
        await tx.checklistItem.findUniqueOrThrow({ where: { id: item.id } }),
        `${action} by owner`,
      );
      await this.audit.record(tx, {
        actorId: user.userId,
        role: "OWNER",
        action,
        entityType: "requirement",
        entityId: requirementId,
        label: requirement.title,
        businessId,
        before: { status: item.status },
        after: { status: statusText(status) },
      });
      return this.entry(tx, businessId, requirementId);
    });
  }

  // Ownership is asked again here: the facts must come from the live profile.
  private async business(user: CurrentUser, businessId: string) {
    const business = await this.businesses.findOwned(user.userId, businessId);
    if (!business) throw new NotFoundException();
    return business;
  }

  // Brings the checklist in line with what is published and the live profile.
  private async sync(
    tx: Tx,
    user: CurrentUser,
    business: BusinessSummary,
    revisions: Revision[],
  ) {
    const { businessId } = business;
    const facts = businessFacts(business);
    const existing = await tx.checklistItem.findMany({
      where: { businessId },
    });
    let changed = false;
    const results = [];

    for (const revision of revisions) {
      const { requirementId } = revision;
      const { applicabilityRule } = requirementView(revision, "Published");
      const found = applicability(applicabilityRule, facts);
      results.push({ requirementId, applicability: found.result });
      const applies = found.result !== "not_applicable";
      const item = existing.find((i) => i.requirementId === requirementId);

      if (!item) {
        // skipDuplicates: two requests at once must not add it twice.
        const [added] = await tx.checklistItem.createManyAndReturn({
          data: [
            {
              createdBy: user.userId,
              isDemo: revision.isDemo,
              businessId,
              requirementId,
              status: applies ? "Not_started" : "Not_applicable",
              applicability: found.result,
              reasonText: found.reason,
            },
          ],
          skipDuplicates: true,
        });
        if (added) {
          changed = true;
          await note(tx, added, "Added to your checklist");
        }
        continue;
      }

      const moved = item.applicability !== found.result;
      if (!moved && item.reasonText === found.reason) continue;
      const lostCompletion = !applies && item.status === "Completed";
      const { count } = await tx.checklistItem.updateMany({
        where: { id: item.id, applicability: item.applicability },
        data: {
          applicability: found.result,
          reasonText: found.reason,
          ...(!applies
            ? { status: "Not_applicable" as const, completedAt: null }
            : item.status === "Not_applicable"
              ? { status: "Not_started" as const }
              : {}),
        },
      });
      if (count && moved) {
        changed = true;
        await note(
          tx,
          item,
          CHANGED[found.result] +
            (lostCompletion ? "; it had been completed" : ""),
        );
      }
    }

    // History only: applicability is always decided from the live profile.
    if (changed)
      await tx.checklistRun.create({
        data: {
          businessId,
          createdBy: user.userId,
          isDemo: true,
          facts,
          results,
        },
      });
  }

  private async entry(tx: Tx, businessId: string, requirementId: string) {
    const item = await tx.checklistItem.findUnique({
      where: { businessId_requirementId: { businessId, requirementId } },
    });
    if (!item) throw new NotFoundException();
    // A retired requirement stays readable, as its last published wording.
    const revision = await tx.requirementRevision.findFirst({
      where: { requirementId, version: { publishedAt: { not: null } } },
      orderBy: { version: { versionNo: "desc" } },
      include: revisionParts,
    });
    if (!revision) throw new NotFoundException();
    const current =
      revision.version.status === "Published" &&
      !revision.requirement.retiredAt;
    return {
      item: (await this.itemViews(tx, [item]))[0],
      requirement: requirementView(
        revision,
        current ? "Published" : "Archived",
      ),
    };
  }

  private async itemViews(tx: Tx, items: ChecklistItem[]) {
    const history = await tx.historyEntry.findMany({
      where: {
        targetType: "checklist_item",
        targetId: { in: items.map((i) => i.id) },
      },
      orderBy: { at: "asc" },
    });
    return items.map((item) => ({
      ...item,
      status: statusText(item.status),
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
      completedAt: item.completedAt && item.completedAt.toISOString(),
      history: history
        .filter((h) => h.targetId === item.id)
        .map((h) => ({ id: h.id, at: h.at.toISOString(), text: h.text })),
    }));
  }
}
