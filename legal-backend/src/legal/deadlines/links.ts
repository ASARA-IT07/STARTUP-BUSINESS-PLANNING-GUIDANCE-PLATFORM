import type { Prisma, ReminderTarget } from "../../generated/prisma/client.js";

type Db = Prisma.TransactionClient;

export async function removeReminders(
  db: Db,
  businessId: string,
  targetIds: string[],
) {
  await db.reminder.deleteMany({
    where: { businessId, targetId: { in: targetIds } },
  });
}

// Call before deleting evidence: its renewal goes, and actions lose the link.
export async function unlinkEvidence(
  db: Db,
  businessId: string,
  evidenceId: string,
) {
  const renewals = await db.deadline.findMany({
    where: { businessId, evidenceId },
  });
  const ids = renewals.map((d) => d.id);
  await removeReminders(db, businessId, ids);
  await db.deadline.deleteMany({ where: { id: { in: ids } } });
  await db.legalAction.updateMany({
    where: { businessId, evidenceId },
    data: { evidenceId: null },
  });
}

// Whether a reminder's target is still there, in this business.
export async function targetExists(
  db: Db,
  businessId: string,
  type: ReminderTarget,
  targetId: string,
) {
  const where = { id: targetId, businessId };
  if (type === "deadline") return !!(await db.deadline.count({ where }));
  if (type === "action") return !!(await db.legalAction.count({ where }));
  return !!(await db.checklistItem.count({
    where: { businessId, requirementId: targetId },
  }));
}
