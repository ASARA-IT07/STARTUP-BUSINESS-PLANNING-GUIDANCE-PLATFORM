import { Module } from "@nestjs/common";
import { BusinessModule } from "../business/business.module.js";
import { ChecklistModule } from "../checklist/checklist.module.js";
import { DeadlinesController } from "./deadlines.controller.js";
import { DeadlinesService } from "./deadlines.service.js";
import { LogNotifier, Notifier } from "./notifier.js";
import { ReminderScheduler } from "./reminder-scheduler.js";
import { RemindersService } from "./reminders.service.js";

@Module({
  imports: [BusinessModule, ChecklistModule],
  controllers: [DeadlinesController],
  providers: [
    DeadlinesService,
    RemindersService,
    ReminderScheduler,
    { provide: Notifier, useClass: LogNotifier },
  ],
})
export class DeadlinesModule {}
