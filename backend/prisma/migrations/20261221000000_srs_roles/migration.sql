-- Legal now uses only the roles of the SRS 2.3: OWNER, CURATOR and ADMIN
-- (the System Administrator). REVIEWER becomes ADMIN. COMPLIANCE_REVIEWER and
-- the evidence review that needed it are removed, so nobody but the owner can
-- read private evidence (BR-37). Stored evidence and its files are kept.

-- 1. The audit log cannot be rewritten (it is append-only), so stop here if it
--    holds entries of the removed role. Archive them first, then run again.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "AuditEntry" WHERE "role"::text = 'COMPLIANCE_REVIEWER') THEN
    RAISE EXCEPTION 'AuditEntry still has COMPLIANCE_REVIEWER entries: archive them before this migration';
  END IF;
END $$;

-- 2. Role: REVIEWER is renamed in place (old audit entries keep their meaning),
--    COMPLIANCE_REVIEWER is dropped.
ALTER TYPE "Role" RENAME VALUE 'REVIEWER' TO 'ADMIN';
ALTER TYPE "Role" RENAME TO "Role_old";
CREATE TYPE "Role" AS ENUM ('OWNER', 'CURATOR', 'ADMIN');
ALTER TABLE "AuditEntry" ALTER COLUMN "role" TYPE "Role" USING "role"::text::"Role";
DROP TYPE "Role_old";

-- 3. The demo people keep their meaning under the new name.
UPDATE "SourceVersion" SET "reviewedBy" = 'demo-admin' WHERE "reviewedBy" = 'demo-reviewer';
UPDATE "TemplateVersion" SET "reviewedBy" = 'demo-admin' WHERE "reviewedBy" = 'demo-reviewer';
UPDATE "ReviewDecision" SET "reviewerId" = 'demo-admin' WHERE "reviewerId" = 'demo-reviewer';

-- 4. Evidence review: decisions about evidence are removed. Everything the
--    owner stored stays.
DELETE FROM "ReviewDecision" WHERE "targetType"::text = 'evidence';
ALTER TYPE "ReviewTarget" RENAME TO "ReviewTarget_old";
CREATE TYPE "ReviewTarget" AS ENUM ('source_version', 'requirement', 'template');
ALTER TABLE "ReviewDecision" ALTER COLUMN "targetType" TYPE "ReviewTarget" USING "targetType"::text::"ReviewTarget";
DROP TYPE "ReviewTarget_old";

ALTER TABLE "Evidence" DROP COLUMN "status", DROP COLUMN "submittedBy";
ALTER TABLE "EvidenceVersion" DROP COLUMN "submittedAt", DROP COLUMN "reviewComment";
DROP TYPE "EvidenceStatus";

-- 5. Actions that came from returned evidence become manual actions.
UPDATE "LegalAction" SET "origin" = 'manual' WHERE "origin"::text = 'returned_evidence';
ALTER TYPE "ActionOrigin" RENAME TO "ActionOrigin_old";
CREATE TYPE "ActionOrigin" AS ENUM ('gap', 'deadline', 'manual');
ALTER TABLE "LegalAction" ALTER COLUMN "origin" TYPE "ActionOrigin" USING "origin"::text::"ActionOrigin";
DROP TYPE "ActionOrigin_old";

-- 6. Requirements that waited for a review are simply in progress now.
UPDATE "ChecklistItem" SET "status" = 'In progress' WHERE "status"::text IN ('Under review', 'Needs attention');
ALTER TABLE "ChecklistItem" DROP CONSTRAINT "ChecklistItem_completed_at";
ALTER TYPE "ChecklistStatus" RENAME TO "ChecklistStatus_old";
CREATE TYPE "ChecklistStatus" AS ENUM ('Not started', 'In progress', 'Evidence required', 'Completed', 'Not applicable');
ALTER TABLE "ChecklistItem" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "ChecklistItem" ALTER COLUMN "status" TYPE "ChecklistStatus" USING "status"::text::"ChecklistStatus";
ALTER TABLE "ChecklistItem" ALTER COLUMN "status" SET DEFAULT 'Not started';
DROP TYPE "ChecklistStatus_old";
ALTER TABLE "ChecklistItem" ADD CONSTRAINT "ChecklistItem_completed_at" CHECK (("status" = 'Completed') = ("completedAt" IS NOT NULL));
