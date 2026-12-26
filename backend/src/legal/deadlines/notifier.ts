import { Injectable, Logger } from "@nestjs/common";
import type { Reminder } from "../../generated/prisma/client.js";

// Where a due reminder is handed over. The team's notification service can
// replace the log line without changing the scheduler.
export abstract class Notifier {
  abstract notify(reminder: Reminder): Promise<void>;
}

@Injectable()
export class LogNotifier extends Notifier {
  private readonly log = new Logger("Reminders");

  // Ids only: titles are the business's private text.
  notify(reminder: Reminder) {
    this.log.log(
      `Reminder ${reminder.id} is due for business ${reminder.businessId}`,
    );
    return Promise.resolve();
  }
}
