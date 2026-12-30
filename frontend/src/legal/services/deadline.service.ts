import type {
  Deadline,
  InternalDeadlineDetails,
  NewReminder,
  Reminder,
} from "@/legal/types/deadline";

export interface DeadlineService {
  listDeadlines(businessId: string): Promise<Deadline[]>;
  createDeadline(
    businessId: string,
    details: InternalDeadlineDetails,
  ): Promise<Deadline>;
  updateDeadline(
    businessId: string,
    deadlineId: string,
    details: InternalDeadlineDetails,
  ): Promise<Deadline>;
  setDeadlineDone(
    businessId: string,
    deadlineId: string,
    done: boolean,
  ): Promise<Deadline>;
  deleteDeadline(businessId: string, deadlineId: string): Promise<void>;
  listReminders(businessId: string): Promise<Reminder[]>;
  createReminder(businessId: string, reminder: NewReminder): Promise<Reminder>;
  dismissReminder(businessId: string, reminderId: string): Promise<Reminder>;
  deleteReminder(businessId: string, reminderId: string): Promise<void>;
}
