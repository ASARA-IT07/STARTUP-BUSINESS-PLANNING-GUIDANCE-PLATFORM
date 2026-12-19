import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ENV } from "../../config/config.module.js";
import type { Env } from "../../config/env.js";
import { PrismaService } from "../../database/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { CurrentUser } from "../auth/current-user.js";
import { BusinessContext } from "../business/business-context.js";
import { ChecklistService } from "../checklist/checklist.service.js";
import { isoDate, todayInSriLanka } from "../common/dates.js";
import { addDays, renewalReminderDate } from "./dates.js";
import type { DeadlineDetails } from "./deadline.schemas.js";
import { removeReminders } from "./links.js";

type Tx = Prisma.TransactionClient;

const parts = {
  citation: { include: { version: true } },
} satisfies Prisma.DeadlineInclude;
type Row = Prisma.DeadlineGetPayload<{ include: typeof parts }>;

// A deadline the server works out, as it should be right now.
interface Wanted {
  type: "statutory" | "internal";
  title: string;
  dueDate: string;
  requirementId: string | null;
  evidenceId: string | null;
  citationProvisionId: string | null;
  citationLabel: string | null;
  createdBy: string;
  isDemo: boolean;
}

// One statutory deadline per requirement, one renewal per piece of evidence.
const key = (d: { evidenceId: string | null; requirementId: string | null }) =>
  d.evidenceId ?? d.requirementId;

// The system's own reminders, as opposed to ones the owner added.
const AUTOMATIC = "system";

@Injectable()
export class DeadlinesService {
  constructor(
    private readonly db: PrismaService,
    private readonly checklist: ChecklistService,
    private readonly businesses: BusinessContext,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async list(user: CurrentUser, businessId: string) {
    await this.sync(user, businessId);
    const rows = await this.db.deadline.findMany({
      where: { businessId },
      include: parts,
      orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }],
    });
    return this.views(businessId, rows);
  }

  async create(
    user: CurrentUser,
    businessId: string,
    details: DeadlineDetails,
  ) {
    const data = await this.columns(user, businessId, details);
    const row = await this.db.deadline.create({
      data: {
        ...data,
        businessId,
        createdBy: user.userId,
        isDemo: true,
        type: "internal",
      },
      include: parts,
    });
    return (await this.views(businessId, [row]))[0];
  }

  async update(
    user: CurrentUser,
    businessId: string,
    deadlineId: string,
    details: DeadlineDetails,
  ) {
    await this.editable(businessId, deadlineId);
    return this.change(
      businessId,
      deadlineId,
      await this.columns(user, businessId, details),
    );
  }

  async setDone(businessId: string, deadlineId: string, done: boolean) {
    await this.editable(businessId, deadlineId);
    return this.change(businessId, deadlineId, { done });
  }

  async remove(businessId: string, deadlineId: string) {
    await this.editable(businessId, deadlineId);
    await this.db.$transaction(async (tx) => {
      await removeReminders(tx, businessId, [deadlineId]);
      await tx.deadline.deleteMany({ where: { id: deadlineId, businessId } });
    });
  }

  // Brings the statutory deadlines and renewals in line with what is published,
  // the live profile and the evidence. Done whenever the owner looks.
  async sync(user: CurrentUser, businessId: string) {
    const wanted = [
      ...(await this.statutory(user, businessId)),
      ...(await this.renewals(businessId)),
    ];
    await this.db.$transaction(async (tx) => {
      const existing = await tx.deadline.findMany({
        where: {
          businessId,
          OR: [{ type: "statutory" }, { evidenceId: { not: null } }],
        },
      });
      for (const { dueDate, ...rest } of wanted) {
        const data = { ...rest, dueDate: new Date(dueDate) };
        const old = existing.find((d) => key(d) === key(rest));
        if (!old) {
          // skipDuplicates: two requests at once must not add it twice.
          const [added] = await tx.deadline.createManyAndReturn({
            data: [{ ...data, businessId }],
            skipDuplicates: true,
          });
          if (added?.evidenceId)
            await this.remind(tx, user, businessId, added.id, dueDate);
          continue;
        }
        const moved = isoDate(old.dueDate) !== dueDate;
        if (
          !moved &&
          old.title === rest.title &&
          old.citationProvisionId === rest.citationProvisionId &&
          old.citationLabel === rest.citationLabel
        )
          continue;
        const { count } = await tx.deadline.updateMany({
          where: { id: old.id, dueDate: old.dueDate },
          data,
        });
        if (count && moved && old.evidenceId) {
          await tx.reminder.deleteMany({
            where: {
              businessId,
              targetId: old.id,
              createdBy: AUTOMATIC,
              status: "pending",
            },
          });
          await this.remind(tx, user, businessId, old.id, dueDate);
        }
      }
      const gone = existing
        .filter((d) => !wanted.some((w) => key(w) === key(d)))
        .map((d) => d.id);
      if (!gone.length) return;
      await removeReminders(tx, businessId, gone);
      await tx.deadline.deleteMany({ where: { id: { in: gone } } });
    });
  }

  // Only from a published date rule with a citation, counted from the day the
  // business was registered. Without that day there is no date to give.
  private async statutory(
    user: CurrentUser,
    businessId: string,
  ): Promise<Wanted[]> {
    const entries = await this.checklist.list(user, businessId);
    const business = await this.businesses.findOwned(user.userId, businessId);
    const registeredOn = business?.registeredOn;
    if (!registeredOn) return [];
    return entries.flatMap(({ item, requirement }) => {
      const rule = requirement.dateRule;
      if (rule?.anchorFact !== "registeredOn") return [];
      if (item.applicability !== "applies") return [];
      return [
        {
          type: "statutory" as const,
          title: requirement.title,
          dueDate: addDays(registeredOn, rule.daysAfter),
          requirementId: requirement.id,
          evidenceId: null,
          citationProvisionId: rule.citation.provisionId,
          citationLabel: rule.citation.label,
          createdBy: user.userId,
          isDemo: requirement.isDemo,
        },
      ];
    });
  }

  private async renewals(businessId: string): Promise<Wanted[]> {
    const rows = await this.db.evidence.findMany({
      where: {
        businessId,
        expiryDate: { not: null },
        // With review on, only accepted evidence has a date worth tracking.
        ...(this.env.EVIDENCE_REVIEW === "on"
          ? { status: "Accepted" as const }
          : {}),
      },
    });
    const items = await this.db.checklistItem.findMany({
      where: { businessId },
    });
    return rows.map((e) => ({
      type: "internal" as const,
      title: `Renew: ${e.title}`,
      dueDate: isoDate(e.expiryDate!),
      requirementId:
        items.find((i) => i.id === e.checklistItemId)?.requirementId ?? null,
      evidenceId: e.id,
      citationProvisionId: null,
      citationLabel: null,
      createdBy: e.createdBy,
      isDemo: e.isDemo,
    }));
  }

  private async remind(
    tx: Tx,
    user: CurrentUser,
    businessId: string,
    deadlineId: string,
    dueDate: string,
  ) {
    await tx.reminder.create({
      data: {
        businessId,
        userId: user.userId,
        createdBy: AUTOMATIC,
        isDemo: true,
        targetType: "deadline",
        targetId: deadlineId,
        remindAt: new Date(renewalReminderDate(dueDate, todayInSriLanka())),
      },
    });
  }

  // Only deadlines the owner added can be changed.
  private async editable(businessId: string, deadlineId: string) {
    const row = await this.db.deadline.findFirst({
      where: { id: deadlineId, businessId },
    });
    if (!row) throw new NotFoundException();
    if (row.type === "statutory")
      throw new ConflictException("Statutory deadlines cannot be changed.");
    if (row.evidenceId)
      throw new ConflictException("Change the evidence's expiry date instead.");
  }

  private async change(
    businessId: string,
    deadlineId: string,
    data: Prisma.DeadlineUncheckedUpdateInput,
  ) {
    const row = await this.db.deadline.update({
      where: { id: deadlineId, businessId },
      data,
      include: parts,
    });
    return (await this.views(businessId, [row]))[0];
  }

  private async columns(
    user: CurrentUser,
    businessId: string,
    details: DeadlineDetails,
  ) {
    const requirementId = details.requirementId || null;
    const actionId = details.actionId || null;
    // Both links must belong to this business.
    if (requirementId)
      await this.checklist.get(user, businessId, requirementId);
    if (
      actionId &&
      !(await this.db.legalAction.count({
        where: { id: actionId, businessId },
      }))
    )
      throw new NotFoundException();
    return {
      title: details.title,
      dueDate: new Date(details.dueDate),
      requirementId,
      actionId,
    };
  }

  private async views(businessId: string, rows: Row[]) {
    const completed = await this.db.checklistItem.findMany({
      where: { businessId, status: "Completed" },
    });
    return rows.map(
      ({ citation, citationProvisionId, citationLabel, ...row }) => ({
        ...row,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
        dueDate: isoDate(row.dueDate),
        citation: citation
          ? {
              sourceId: citation.version.sourceId,
              versionId: citation.versionId,
              provisionId: citationProvisionId!,
              label: citationLabel!,
            }
          : null,
        // A statutory deadline is done while its requirement is completed.
        done:
          row.type === "statutory"
            ? completed.some((i) => i.requirementId === row.requirementId)
            : row.done,
      }),
    );
  }
}
