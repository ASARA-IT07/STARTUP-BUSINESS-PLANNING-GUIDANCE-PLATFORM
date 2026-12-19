-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "ChecklistStatus" AS ENUM ('Not started', 'In progress', 'Evidence required', 'Under review', 'Needs attention', 'Completed', 'Not applicable');

-- CreateEnum
CREATE TYPE "Applicability" AS ENUM ('applies', 'unknown', 'not_applicable');

-- CreateEnum
CREATE TYPE "EvidenceStatus" AS ENUM ('Draft', 'Submitted', 'Under review', 'Accepted', 'Returned', 'Replaced');

-- CreateEnum
CREATE TYPE "ActionStatus" AS ENUM ('To do', 'In progress', 'Completed', 'Cancelled');

-- CreateEnum
CREATE TYPE "VersionStatus" AS ENUM ('Draft', 'Submitted', 'In review', 'Approved', 'Returned', 'Published', 'Superseded', 'Archived');

-- CreateEnum
CREATE TYPE "Priority" AS ENUM ('High', 'Medium', 'Low');

-- CreateEnum
CREATE TYPE "SourceType" AS ENUM ('Act', 'Regulation', 'Rule', 'Gazette', 'Circular', 'Guidance');

-- CreateEnum
CREATE TYPE "ProvisionKind" AS ENUM ('part', 'chapter', 'section', 'subsection');

-- CreateEnum
CREATE TYPE "ActionOrigin" AS ENUM ('gap', 'returned_evidence', 'deadline', 'manual');

-- CreateEnum
CREATE TYPE "DeadlineType" AS ENUM ('statutory', 'internal');

-- CreateEnum
CREATE TYPE "ReminderTarget" AS ENUM ('deadline', 'action', 'requirement');

-- CreateEnum
CREATE TYPE "ReminderStatus" AS ENUM ('pending', 'shown');

-- CreateEnum
CREATE TYPE "MessageRole" AS ENUM ('user', 'assistant');

-- CreateEnum
CREATE TYPE "MessageStatus" AS ENUM ('streaming', 'done', 'failed', 'not_available');

-- CreateEnum
CREATE TYPE "Rating" AS ENUM ('helpful', 'not_helpful');

-- CreateEnum
CREATE TYPE "FeedbackStatus" AS ENUM ('open', 'resolved');

-- CreateEnum
CREATE TYPE "ReviewTarget" AS ENUM ('source_version', 'requirement', 'template', 'evidence');

-- CreateEnum
CREATE TYPE "Decision" AS ENUM ('approved', 'returned');

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('OWNER', 'CURATOR', 'REVIEWER', 'COMPLIANCE_REVIEWER');

-- CreateEnum
CREATE TYPE "HistoryTarget" AS ENUM ('source_version', 'checklist_item', 'evidence');

-- CreateEnum
CREATE TYPE "Visibility" AS ENUM ('private', 'public');

-- CreateTable
CREATE TABLE "LegalSource" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdBy" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "title" TEXT NOT NULL,
    "type" "SourceType" NOT NULL,
    "authority" TEXT NOT NULL,
    "officialRef" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "officialUrl" TEXT NOT NULL,
    "enactmentDate" DATE NOT NULL,
    "effectiveDate" DATE NOT NULL,
    "lastReviewedAt" DATE,

    CONSTRAINT "LegalSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SourceVersion" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdBy" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "sourceId" UUID NOT NULL,
    "versionNo" INTEGER NOT NULL,
    "status" "VersionStatus" NOT NULL DEFAULT 'Draft',
    "effectiveFrom" DATE NOT NULL,
    "effectiveTo" DATE,
    "fileId" UUID,
    "contentHash" TEXT,
    "submittedBy" TEXT,
    "reviewedBy" TEXT,
    "publishedAt" TIMESTAMPTZ(3),
    "comment" TEXT,
    "revision" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "SourceVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Provision" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdBy" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "versionId" UUID NOT NULL,
    "parentId" UUID,
    "kind" "ProvisionKind" NOT NULL,
    "number" TEXT NOT NULL,
    "heading" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "order" INTEGER NOT NULL,

    CONSTRAINT "Provision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LegalRequirement" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdBy" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "code" TEXT NOT NULL,
    "stepOrder" INTEGER,
    "retiredAt" TIMESTAMPTZ(3),

    CONSTRAINT "LegalRequirement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RequirementRevision" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdBy" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "requirementId" UUID NOT NULL,
    "versionId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "explanation" TEXT NOT NULL,
    "applicabilityRule" JSONB NOT NULL,
    "dateDaysAfter" INTEGER,
    "dateAnchorFact" TEXT,
    "dateProvisionId" UUID,
    "dateLabel" TEXT,

    CONSTRAINT "RequirementRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EvidenceRule" (
    "id" UUID NOT NULL,
    "revisionId" UUID NOT NULL,
    "ruleKey" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "required" BOOLEAN NOT NULL,

    CONSTRAINT "EvidenceRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RequirementCitation" (
    "revisionId" UUID NOT NULL,
    "provisionId" UUID NOT NULL,
    "label" TEXT NOT NULL,

    CONSTRAINT "RequirementCitation_pkey" PRIMARY KEY ("revisionId","provisionId")
);

-- CreateTable
CREATE TABLE "ChecklistRun" (
    "id" UUID NOT NULL,
    "businessId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "facts" JSONB NOT NULL,
    "results" JSONB NOT NULL,

    CONSTRAINT "ChecklistRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChecklistItem" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdBy" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "businessId" TEXT NOT NULL,
    "requirementId" UUID NOT NULL,
    "status" "ChecklistStatus" NOT NULL DEFAULT 'Not started',
    "applicability" "Applicability" NOT NULL,
    "reasonText" TEXT NOT NULL,
    "completedAt" TIMESTAMPTZ(3),
    "guidanceUpdated" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ChecklistItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoredFile" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "storageKey" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "sha256" TEXT,
    "visibility" "Visibility" NOT NULL DEFAULT 'private',

    CONSTRAINT "StoredFile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Evidence" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdBy" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "businessId" TEXT NOT NULL,
    "checklistItemId" UUID NOT NULL,
    "ruleKey" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "referenceNo" TEXT NOT NULL,
    "issueDate" DATE,
    "expiryDate" DATE,
    "status" "EvidenceStatus" NOT NULL DEFAULT 'Draft',
    "submittedBy" TEXT,

    CONSTRAINT "Evidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EvidenceVersion" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdBy" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "businessId" TEXT NOT NULL,
    "evidenceId" UUID NOT NULL,
    "fileId" UUID NOT NULL,
    "versionNo" INTEGER NOT NULL,
    "submittedAt" TIMESTAMPTZ(3),
    "reviewComment" TEXT,

    CONSTRAINT "EvidenceVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LegalAction" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdBy" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "businessId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "origin" "ActionOrigin" NOT NULL,
    "requirementId" UUID,
    "evidenceId" UUID,
    "priority" "Priority" NOT NULL,
    "startDate" DATE,
    "dueDate" DATE,
    "status" "ActionStatus" NOT NULL DEFAULT 'To do',
    "notes" TEXT NOT NULL,
    "completedAt" TIMESTAMPTZ(3),

    CONSTRAINT "LegalAction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Deadline" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdBy" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "businessId" TEXT NOT NULL,
    "type" "DeadlineType" NOT NULL,
    "title" TEXT NOT NULL,
    "dueDate" DATE NOT NULL,
    "requirementId" UUID,
    "actionId" UUID,
    "evidenceId" UUID,
    "citationProvisionId" UUID,
    "citationLabel" TEXT,
    "done" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Deadline_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reminder" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdBy" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "businessId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "targetType" "ReminderTarget" NOT NULL,
    "targetId" UUID NOT NULL,
    "remindAt" DATE NOT NULL,
    "status" "ReminderStatus" NOT NULL DEFAULT 'pending',

    CONSTRAINT "Reminder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentTemplate" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdBy" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "sourceId" UUID NOT NULL,

    CONSTRAINT "DocumentTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TemplateVersion" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdBy" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "templateId" UUID NOT NULL,
    "versionNo" INTEGER NOT NULL,
    "versionDate" DATE NOT NULL,
    "title" TEXT NOT NULL,
    "businessTypes" TEXT[],
    "status" "VersionStatus" NOT NULL DEFAULT 'Draft',
    "fileId" UUID NOT NULL,
    "submittedBy" TEXT,
    "reviewedBy" TEXT,
    "comment" TEXT,

    CONSTRAINT "TemplateVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Conversation" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdBy" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "businessId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "archivedAt" TIMESTAMPTZ(3),
    "lastMessageAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Conversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Message" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdBy" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "businessId" TEXT NOT NULL,
    "conversationId" UUID NOT NULL,
    "role" "MessageRole" NOT NULL,
    "content" TEXT NOT NULL,
    "status" "MessageStatus" NOT NULL,
    "modelUsed" TEXT,
    "facts" TEXT[],
    "requirementId" UUID,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessageCitation" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdBy" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "businessId" TEXT NOT NULL,
    "messageId" UUID NOT NULL,
    "versionId" UUID NOT NULL,
    "provisionId" UUID NOT NULL,
    "chunkId" UUID,
    "label" TEXT NOT NULL,
    "versionDate" DATE NOT NULL,

    CONSTRAINT "MessageCitation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnswerFeedback" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdBy" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "businessId" TEXT NOT NULL,
    "messageId" UUID NOT NULL,
    "rating" "Rating",
    "issueType" TEXT,
    "comment" TEXT NOT NULL,
    "status" "FeedbackStatus" NOT NULL DEFAULT 'open',

    CONSTRAINT "AnswerFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KnowledgeChunk" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "versionId" UUID NOT NULL,
    "provisionId" UUID NOT NULL,
    "text" TEXT NOT NULL,
    "isCurrent" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "KnowledgeChunk_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReviewDecision" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdBy" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "targetType" "ReviewTarget" NOT NULL,
    "targetId" UUID NOT NULL,
    "submitterId" TEXT NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "decision" "Decision" NOT NULL,
    "comment" TEXT NOT NULL,

    CONSTRAINT "ReviewDecision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditEntry" (
    "id" UUID NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorId" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "businessId" TEXT,
    "before" JSONB,
    "after" JSONB,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "AuditEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HistoryEntry" (
    "id" UUID NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "targetType" "HistoryTarget" NOT NULL,
    "targetId" UUID NOT NULL,
    "businessId" TEXT,
    "text" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "HistoryEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_LegalRequirementToTemplateVersion" (
    "A" UUID NOT NULL,
    "B" UUID NOT NULL,

    CONSTRAINT "_LegalRequirementToTemplateVersion_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "SourceVersion_sourceId_versionNo_key" ON "SourceVersion"("sourceId", "versionNo");

-- CreateIndex
CREATE INDEX "Provision_versionId_idx" ON "Provision"("versionId");

-- CreateIndex
CREATE UNIQUE INDEX "Provision_id_versionId_key" ON "Provision"("id", "versionId");

-- CreateIndex
CREATE UNIQUE INDEX "LegalRequirement_code_key" ON "LegalRequirement"("code");

-- CreateIndex
CREATE UNIQUE INDEX "RequirementRevision_requirementId_versionId_key" ON "RequirementRevision"("requirementId", "versionId");

-- CreateIndex
CREATE UNIQUE INDEX "EvidenceRule_revisionId_ruleKey_key" ON "EvidenceRule"("revisionId", "ruleKey");

-- CreateIndex
CREATE INDEX "ChecklistRun_businessId_createdAt_idx" ON "ChecklistRun"("businessId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ChecklistItem_businessId_requirementId_key" ON "ChecklistItem"("businessId", "requirementId");

-- CreateIndex
CREATE UNIQUE INDEX "ChecklistItem_id_businessId_key" ON "ChecklistItem"("id", "businessId");

-- CreateIndex
CREATE UNIQUE INDEX "StoredFile_storageKey_key" ON "StoredFile"("storageKey");

-- CreateIndex
CREATE INDEX "Evidence_businessId_idx" ON "Evidence"("businessId");

-- CreateIndex
CREATE UNIQUE INDEX "Evidence_id_businessId_key" ON "Evidence"("id", "businessId");

-- CreateIndex
CREATE INDEX "EvidenceVersion_businessId_idx" ON "EvidenceVersion"("businessId");

-- CreateIndex
CREATE UNIQUE INDEX "EvidenceVersion_evidenceId_versionNo_key" ON "EvidenceVersion"("evidenceId", "versionNo");

-- CreateIndex
CREATE INDEX "LegalAction_businessId_idx" ON "LegalAction"("businessId");

-- CreateIndex
CREATE UNIQUE INDEX "LegalAction_id_businessId_key" ON "LegalAction"("id", "businessId");

-- CreateIndex
CREATE INDEX "Deadline_businessId_dueDate_idx" ON "Deadline"("businessId", "dueDate");

-- CreateIndex
CREATE INDEX "Reminder_businessId_userId_idx" ON "Reminder"("businessId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "TemplateVersion_templateId_versionNo_key" ON "TemplateVersion"("templateId", "versionNo");

-- CreateIndex
CREATE INDEX "Conversation_businessId_userId_lastMessageAt_idx" ON "Conversation"("businessId", "userId", "lastMessageAt");

-- CreateIndex
CREATE UNIQUE INDEX "Conversation_id_businessId_key" ON "Conversation"("id", "businessId");

-- CreateIndex
CREATE INDEX "Message_conversationId_idx" ON "Message"("conversationId");

-- CreateIndex
CREATE UNIQUE INDEX "Message_id_businessId_key" ON "Message"("id", "businessId");

-- CreateIndex
CREATE INDEX "AnswerFeedback_status_idx" ON "AnswerFeedback"("status");

-- CreateIndex
CREATE INDEX "KnowledgeChunk_versionId_idx" ON "KnowledgeChunk"("versionId");

-- CreateIndex
CREATE INDEX "ReviewDecision_targetType_targetId_idx" ON "ReviewDecision"("targetType", "targetId");

-- CreateIndex
CREATE INDEX "AuditEntry_entityType_entityId_idx" ON "AuditEntry"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "AuditEntry_at_idx" ON "AuditEntry"("at");

-- CreateIndex
CREATE INDEX "HistoryEntry_targetType_targetId_idx" ON "HistoryEntry"("targetType", "targetId");

-- CreateIndex
CREATE INDEX "_LegalRequirementToTemplateVersion_B_index" ON "_LegalRequirementToTemplateVersion"("B");

-- AddForeignKey
ALTER TABLE "SourceVersion" ADD CONSTRAINT "SourceVersion_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "LegalSource"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SourceVersion" ADD CONSTRAINT "SourceVersion_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "StoredFile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Provision" ADD CONSTRAINT "Provision_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "SourceVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Provision" ADD CONSTRAINT "Provision_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Provision"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequirementRevision" ADD CONSTRAINT "RequirementRevision_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "LegalRequirement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequirementRevision" ADD CONSTRAINT "RequirementRevision_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "SourceVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequirementRevision" ADD CONSTRAINT "RequirementRevision_dateProvisionId_fkey" FOREIGN KEY ("dateProvisionId") REFERENCES "Provision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceRule" ADD CONSTRAINT "EvidenceRule_revisionId_fkey" FOREIGN KEY ("revisionId") REFERENCES "RequirementRevision"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequirementCitation" ADD CONSTRAINT "RequirementCitation_revisionId_fkey" FOREIGN KEY ("revisionId") REFERENCES "RequirementRevision"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequirementCitation" ADD CONSTRAINT "RequirementCitation_provisionId_fkey" FOREIGN KEY ("provisionId") REFERENCES "Provision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChecklistItem" ADD CONSTRAINT "ChecklistItem_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "LegalRequirement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Evidence" ADD CONSTRAINT "Evidence_checklistItemId_businessId_fkey" FOREIGN KEY ("checklistItemId", "businessId") REFERENCES "ChecklistItem"("id", "businessId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceVersion" ADD CONSTRAINT "EvidenceVersion_evidenceId_businessId_fkey" FOREIGN KEY ("evidenceId", "businessId") REFERENCES "Evidence"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceVersion" ADD CONSTRAINT "EvidenceVersion_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "StoredFile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LegalAction" ADD CONSTRAINT "LegalAction_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "LegalRequirement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LegalAction" ADD CONSTRAINT "LegalAction_evidenceId_businessId_fkey" FOREIGN KEY ("evidenceId", "businessId") REFERENCES "Evidence"("id", "businessId") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Deadline" ADD CONSTRAINT "Deadline_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "LegalRequirement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Deadline" ADD CONSTRAINT "Deadline_actionId_businessId_fkey" FOREIGN KEY ("actionId", "businessId") REFERENCES "LegalAction"("id", "businessId") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Deadline" ADD CONSTRAINT "Deadline_evidenceId_businessId_fkey" FOREIGN KEY ("evidenceId", "businessId") REFERENCES "Evidence"("id", "businessId") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Deadline" ADD CONSTRAINT "Deadline_citationProvisionId_fkey" FOREIGN KEY ("citationProvisionId") REFERENCES "Provision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentTemplate" ADD CONSTRAINT "DocumentTemplate_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "LegalSource"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemplateVersion" ADD CONSTRAINT "TemplateVersion_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "DocumentTemplate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemplateVersion" ADD CONSTRAINT "TemplateVersion_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "StoredFile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_conversationId_businessId_fkey" FOREIGN KEY ("conversationId", "businessId") REFERENCES "Conversation"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessageCitation" ADD CONSTRAINT "MessageCitation_messageId_businessId_fkey" FOREIGN KEY ("messageId", "businessId") REFERENCES "Message"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessageCitation" ADD CONSTRAINT "MessageCitation_provisionId_versionId_fkey" FOREIGN KEY ("provisionId", "versionId") REFERENCES "Provision"("id", "versionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessageCitation" ADD CONSTRAINT "MessageCitation_chunkId_fkey" FOREIGN KEY ("chunkId") REFERENCES "KnowledgeChunk"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnswerFeedback" ADD CONSTRAINT "AnswerFeedback_messageId_businessId_fkey" FOREIGN KEY ("messageId", "businessId") REFERENCES "Message"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KnowledgeChunk" ADD CONSTRAINT "KnowledgeChunk_provisionId_versionId_fkey" FOREIGN KEY ("provisionId", "versionId") REFERENCES "Provision"("id", "versionId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_LegalRequirementToTemplateVersion" ADD CONSTRAINT "_LegalRequirementToTemplateVersion_A_fkey" FOREIGN KEY ("A") REFERENCES "LegalRequirement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_LegalRequirementToTemplateVersion" ADD CONSTRAINT "_LegalRequirementToTemplateVersion_B_fkey" FOREIGN KEY ("B") REFERENCES "TemplateVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Rules Prisma cannot express. Keep these when editing the schema.

-- Only one published version of a source or template at a time.
CREATE UNIQUE INDEX "SourceVersion_one_published" ON "SourceVersion" ("sourceId") WHERE "status" = 'Published';
CREATE UNIQUE INDEX "TemplateVersion_one_published" ON "TemplateVersion" ("templateId") WHERE "status" = 'Published';

-- Nobody reviews their own submission.
ALTER TABLE "SourceVersion" ADD CONSTRAINT "SourceVersion_no_self_review" CHECK ("reviewedBy" IS NULL OR "reviewedBy" IS DISTINCT FROM "submittedBy");
ALTER TABLE "TemplateVersion" ADD CONSTRAINT "TemplateVersion_no_self_review" CHECK ("reviewedBy" IS NULL OR "reviewedBy" IS DISTINCT FROM "submittedBy");
ALTER TABLE "ReviewDecision" ADD CONSTRAINT "ReviewDecision_no_self_review" CHECK ("reviewerId" <> "submitterId");
ALTER TABLE "ReviewDecision" ADD CONSTRAINT "ReviewDecision_return_needs_comment" CHECK ("decision" <> 'returned' OR length(btrim("comment")) > 0);

-- A statutory deadline comes from a requirement and cites its source.
ALTER TABLE "Deadline" ADD CONSTRAINT "Deadline_statutory_cited" CHECK (
  CASE WHEN "type" = 'statutory'
    THEN "requirementId" IS NOT NULL AND "citationProvisionId" IS NOT NULL AND "citationLabel" IS NOT NULL
    ELSE "citationProvisionId" IS NULL AND "citationLabel" IS NULL
  END);
ALTER TABLE "RequirementRevision" ADD CONSTRAINT "RequirementRevision_date_rule_complete" CHECK (
  num_nonnulls("dateDaysAfter", "dateAnchorFact", "dateProvisionId", "dateLabel") IN (0, 4));

ALTER TABLE "ChecklistItem" ADD CONSTRAINT "ChecklistItem_completed_at" CHECK (("status" = 'Completed') = ("completedAt" IS NOT NULL));
ALTER TABLE "StoredFile" ADD CONSTRAINT "StoredFile_size" CHECK ("sizeBytes" >= 0);

-- The audit log is append-only.
CREATE FUNCTION audit_is_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'AuditEntry is append-only';
END $$;
CREATE TRIGGER "AuditEntry_no_change" BEFORE UPDATE OR DELETE ON "AuditEntry" FOR EACH ROW EXECUTE FUNCTION audit_is_append_only();
CREATE TRIGGER "AuditEntry_no_truncate" BEFORE TRUNCATE ON "AuditEntry" FOR EACH STATEMENT EXECUTE FUNCTION audit_is_append_only();
