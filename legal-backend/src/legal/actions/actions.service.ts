import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service.js";
import type {
  ActionStatus,
  LegalAction,
} from "../../generated/prisma/client.js";
import { AuditService } from "../audit/audit.service.js";
import type { CurrentUser } from "../auth/current-user.js";
import { ChecklistService } from "../checklist/checklist.service.js";
import { isoDate } from "../common/dates.js";
import { removeReminders } from "../deadlines/links.js";
import { statusText } from "../sources/source.views.js";
import type {
  ActionDetails,
  NewAction,
  StatusChange,
} from "./action.schemas.js";

const view = (row: LegalAction) => ({
  ...row,
  status: statusText(row.status),
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
  startDate: row.startDate && isoDate(row.startDate),
  dueDate: row.dueDate && isoDate(row.dueDate),
  completedAt: row.completedAt && row.completedAt.toISOString(),
});

// Nothing here changes a requirement: finishing an action is not completion.
// Every lookup uses both the id and the business.
@Injectable()
export class ActionsService {
  constructor(
    private readonly db: PrismaService,
    private readonly audit: AuditService,
    private readonly checklist: ChecklistService,
  ) {}

  async list(businessId: string) {
    const rows = await this.db.legalAction.findMany({
      where: { businessId },
      orderBy: { createdAt: "asc" },
    });
    return rows.map(view);
  }

  async create(
    user: CurrentUser,
    businessId: string,
    { details, source }: NewAction,
  ) {
    const evidenceId = source?.evidenceId ?? null;
    if (
      evidenceId &&
      !(await this.db.evidence.count({
        where: { id: evidenceId, businessId },
      }))
    )
      throw new NotFoundException();
    const data = await this.columns(user, businessId, details);
    const row = await this.db.legalAction.create({
      data: {
        ...data,
        businessId,
        createdBy: user.userId,
        isDemo: true,
        origin: source?.origin ?? "manual",
        evidenceId,
      },
    });
    return view(row);
  }

  async update(
    user: CurrentUser,
    businessId: string,
    actionId: string,
    details: ActionDetails,
  ) {
    await this.find(businessId, actionId);
    const data = await this.columns(user, businessId, details);
    const row = await this.db.legalAction.update({
      where: { id_businessId: { id: actionId, businessId } },
      data,
    });
    return view(row);
  }

  async setStatus(
    user: CurrentUser,
    businessId: string,
    actionId: string,
    { status }: StatusChange,
  ) {
    const before = await this.find(businessId, actionId);
    const next = status.replaceAll(" ", "_") as ActionStatus;
    if (before.status === next) return view(before);
    return this.db.$transaction(async (tx) => {
      const row = await tx.legalAction.update({
        where: { id_businessId: { id: actionId, businessId } },
        data: {
          status: next,
          completedAt: next === "Completed" ? new Date() : null,
        },
      });
      await this.audit.record(tx, {
        actorId: user.userId,
        role: "OWNER",
        action: "Action status changed",
        entityType: "action",
        entityId: actionId,
        label: row.title,
        businessId,
        before: { status: statusText(before.status) },
        after: { status },
      });
      return view(row);
    });
  }

  async remove(businessId: string, actionId: string) {
    await this.find(businessId, actionId);
    await this.db.$transaction(async (tx) => {
      // Deadlines that pointed here stay, without the link.
      await tx.deadline.updateMany({
        where: { actionId, businessId },
        data: { actionId: null },
      });
      await removeReminders(tx, businessId, [actionId]);
      await tx.legalAction.deleteMany({ where: { id: actionId, businessId } });
    });
  }

  private async find(businessId: string, actionId: string) {
    const row = await this.db.legalAction.findFirst({
      where: { id: actionId, businessId },
    });
    if (!row) throw new NotFoundException();
    return row;
  }

  private async columns(
    user: CurrentUser,
    businessId: string,
    details: ActionDetails,
  ) {
    const requirementId = details.requirementId || null;
    // Refuses a requirement that is not on this business's checklist.
    if (requirementId)
      await this.checklist.get(user, businessId, requirementId);
    return {
      ...details,
      requirementId,
      startDate: details.startDate ? new Date(details.startDate) : null,
      dueDate: details.dueDate ? new Date(details.dueDate) : null,
    };
  }
}
