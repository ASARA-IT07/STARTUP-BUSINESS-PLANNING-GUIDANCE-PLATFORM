import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service.js";
import { todayInSriLanka } from "../common/dates.js";
import { targetExists } from "./links.js";
import { Notifier } from "./notifier.js";

const HOUR = 60 * 60 * 1000;

// Looks for due reminders when the server starts and then every hour.
@Injectable()
export class ReminderScheduler
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly log = new Logger("Reminders");
  private timer?: NodeJS.Timeout;
  private running: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly db: PrismaService,
    private readonly notifier: Notifier,
  ) {}

  onApplicationBootstrap() {
    this.tick();
    this.timer = setInterval(() => this.tick(), HOUR);
    this.timer.unref();
  }

  async onModuleDestroy() {
    clearInterval(this.timer);
    await this.running;
  }

  // Hands each due reminder to the notifier once. Returns how many it did.
  async run(today = todayInSriLanka()) {
    const due = await this.db.reminder.findMany({
      where: {
        status: "pending",
        firedAt: null,
        remindAt: { lte: new Date(today) },
      },
    });
    let sent = 0;
    for (const reminder of due) {
      const { id, businessId, targetType, targetId } = reminder;
      // Claimed first, so two runs cannot both send it.
      const { count } = await this.db.reminder.updateMany({
        where: { id, firedAt: null },
        data: { firedAt: new Date() },
      });
      if (!count) continue;
      if (!(await targetExists(this.db, businessId, targetType, targetId)))
        continue;
      try {
        await this.notifier.notify(reminder);
        sent += 1;
      } catch (error) {
        // Tried again on the next run.
        await this.db.reminder.updateMany({
          where: { id },
          data: { firedAt: null },
        });
        this.log.error(`Could not send reminder ${id}`, error);
      }
    }
    return sent;
  }

  private tick() {
    this.running = this.run().catch((error: unknown) =>
      this.log.error("Reminder check failed", error),
    );
  }
}
