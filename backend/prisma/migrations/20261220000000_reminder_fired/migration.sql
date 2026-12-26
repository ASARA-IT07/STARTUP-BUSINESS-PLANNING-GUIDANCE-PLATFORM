-- When the scheduler picked a reminder up, so it is handled only once.
ALTER TABLE "Reminder" ADD COLUMN "firedAt" TIMESTAMPTZ(3);

-- Deadlines worked out by the server must not be added twice.
CREATE UNIQUE INDEX "Deadline_one_statutory" ON "Deadline" ("businessId", "requirementId") WHERE "type" = 'statutory';
CREATE UNIQUE INDEX "Deadline_one_renewal" ON "Deadline" ("evidenceId") WHERE "evidenceId" IS NOT NULL;
