import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service.js";
import type { Reminder } from "../../generated/prisma/client.js";
import type { CurrentUser } from "../auth/current-user.js";
import { ChecklistService } from "../checklist/checklist.service.js";
import { isoDate, todayInSriLanka } from "../common/dates.js";
import type { NewReminder } from "./deadline.schemas.js";
import { DeadlinesService } from "./deadlines.service.js";
import { targetExists } from "./links.js";

// When the scheduler picked it up is the server's own business.
const view = (row: Reminder) => ({
  ...row,
  // Left out of the answer.
  firedAt: undefined,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
  remindAt: isoDate(row.remindAt),
});

// The signed-in owner's own reminders. In the app only (D13).
@Injectable()
export class RemindersService {
  constructor(
    private readonly db: PrismaService,
    private readonly deadlines: DeadlinesService,
    private readonly checklist: ChecklistService,
  ) {}

  async list(user: CurrentUser, businessId: string) {
    // So a new renewal's automatic reminder is already here.
    await this.deadlines.sync(user, businessId);
    const rows = await this.db.reminder.findMany({
      where: { businessId, userId: user.userId },
      orderBy: [{ remindAt: "asc" }, { createdAt: "asc" }],
    });
    // Reminders whose target has gone are left out.
    const there = await Promise.all(
      rows.map((r) =>
        targetExists(this.db, businessId, r.targetType, r.targetId),
      ),
    );
    return rows.filter((_, i) => there[i]).map(view);
  }

  async create(user: CurrentUser, businessId: string, reminder: NewReminder) {
    const { targetType, targetId, remindAt } = reminder;
    if (targetType === "requirement")
      await this.checklist.get(user, businessId, targetId);
    else if (!(await targetExists(this.db, businessId, targetType, targetId)))
      throw new NotFoundException();
    if (remindAt < todayInSriLanka())
      throw new BadRequestException("Choose today or a later date.");
    const row = await this.db.reminder.create({
      data: {
        businessId,
        userId: user.userId,
        createdBy: user.userId,
        isDemo: true,
        targetType,
        targetId,
        remindAt: new Date(remindAt),
      },
    });
    return view(row);
  }

  async dismiss(user: CurrentUser, businessId: string, reminderId: string) {
    const where = { id: reminderId, businessId, userId: user.userId };
    const { count } = await this.db.reminder.updateMany({
      where,
      data: { status: "shown" },
    });
    if (!count) throw new NotFoundException();
    return view(await this.db.reminder.findFirstOrThrow({ where }));
  }

  async remove(user: CurrentUser, businessId: string, reminderId: string) {
    const { count } = await this.db.reminder.deleteMany({
      where: { id: reminderId, businessId, userId: user.userId },
    });
    if (!count) throw new NotFoundException();
  }
}
