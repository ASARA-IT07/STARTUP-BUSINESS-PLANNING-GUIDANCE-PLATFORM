import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ENV } from "../../config/config.module.js";
import type { Env } from "../../config/env.js";
import { PrismaService } from "../../database/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../audit/audit.service.js";
import type { CurrentUser } from "../auth/current-user.js";
import { BusinessContext } from "../business/business-context.js";
import { FileLinks } from "../files/file-links.js";
import { FileStorage } from "../files/file-storage.js";
import { revisionParts } from "../requirements/requirement.views.js";
import { canReadEvidence } from "./evidence-access.js";
import {
  evidenceParts,
  evidenceViews,
  noteEvidence,
  noteItem,
  type EvidenceRow,
} from "./evidence.views.js";

type Tx = Prisma.TransactionClient;

const WAITING = ["Submitted", "Under_review"] as const;
// History lines a reviewer may see. The others can name draft files.
const SHARED = /^(Submitted|Opened|Accepted|Returned)/;

// The Compliance Reviewer's side (D2).
@Injectable()
export class EvidenceReviewService {
  constructor(
    private readonly db: PrismaService,
    private readonly audit: AuditService,
    private readonly businesses: BusinessContext,
    private readonly storage: FileStorage,
    private readonly links: FileLinks,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async queue(user: CurrentUser) {
    if (this.env.EVIDENCE_REVIEW !== "on") return [];
    const rows = await this.db.evidence.findMany({
      where: { status: { in: [...WAITING] } },
      include: evidenceParts,
      orderBy: { updatedAt: "asc" },
    });
    return Promise.all(rows.map((row) => this.describe(this.db, user, row)));
  }

  // Every opening is written to the audit log.
  async open(user: CurrentUser, evidenceId: string) {
    return this.db.$transaction(async (tx) => {
      const row = await this.reviewable(tx, user, evidenceId);
      const { count } = await tx.evidence.updateMany({
        where: { id: row.id, status: "Submitted" },
        data: { status: "Under_review" },
      });
      if (count) await noteEvidence(tx, row, "Opened by a reviewer");
      await this.log(tx, user, row, "Viewed");
      const fresh = await this.reviewable(tx, user, evidenceId);
      const { revision } = await this.requirement(tx, row);
      return {
        ...(await this.describe(tx, user, fresh)),
        rules: revision.evidenceRules.map((r) => ({
          id: r.ruleKey,
          description: r.description,
          required: r.required,
        })),
      };
    });
  }

  async fileLink(user: CurrentUser, evidenceId: string, versionId: string) {
    return this.db.$transaction(async (tx) => {
      const row = await this.reviewable(tx, user, evidenceId);
      const version = row.versions.find(
        (v) => v.id === versionId && v.submittedAt,
      );
      if (!version || !(await this.storage.read(version.file.storageKey)))
        throw new NotFoundException();
      await this.log(tx, user, row, "File opened");
      return this.links.create(version.fileId);
    });
  }

  async accept(user: CurrentUser, evidenceId: string) {
    await this.db.$transaction(async (tx) => {
      const row = await this.reviewable(tx, user, evidenceId);
      // Lock the requirement: two acceptances at once must see each other.
      const item = await tx.checklistItem.update({
        where: { id: row.checklistItemId },
        data: { updatedAt: new Date() },
      });
      await this.decide(tx, user, row, "Accepted", "");
      await noteEvidence(tx, row, "Accepted by Nova reviewer");
      await noteItem(tx, row, `Evidence accepted: ${row.title}`);

      const { revision, retired } = await this.requirement(tx, row);
      const all = await tx.evidence.findMany({
        where: { checklistItemId: item.id },
      });
      const required = revision.evidenceRules.filter((r) => r.required);
      const covered = required.every((rule) =>
        all.some((e) => e.ruleKey === rule.ruleKey && e.status === "Accepted"),
      );
      const blocked = all.some((e) =>
        ["Submitted", "Under_review", "Returned"].includes(e.status),
      );
      if (
        retired ||
        item.applicability !== "applies" ||
        !required.length ||
        !covered ||
        blocked
      )
        return;
      await tx.checklistItem.update({
        where: { id: item.id },
        data: {
          status: "Completed",
          completedAt: new Date(),
          guidanceUpdated: false,
        },
      });
      await noteItem(tx, row, "Completed by accepted evidence");
      await this.audit.record(tx, {
        actorId: user.userId,
        role: "COMPLIANCE_REVIEWER",
        action: "Completed by accepted evidence",
        entityType: "requirement",
        entityId: item.requirementId,
        label: revision.title,
        businessId: row.businessId,
      });
    });
  }

  async sendBack(user: CurrentUser, evidenceId: string, comment: string) {
    await this.db.$transaction(async (tx) => {
      const row = await this.reviewable(tx, user, evidenceId);
      await this.decide(tx, user, row, "Returned", comment);
      await tx.evidenceVersion.update({
        where: { id: row.versions.at(-1)!.id },
        data: { reviewComment: comment },
      });
      await noteEvidence(tx, row, `Returned: ${comment}`);
      await noteItem(
        tx,
        row,
        `Evidence returned: ${row.title}`,
        "Needs_attention",
      );
    });
  }

  // Submitted evidence only, never the caller's own.
  private async reviewable(tx: Tx, user: CurrentUser, evidenceId: string) {
    if (this.env.EVIDENCE_REVIEW !== "on")
      throw new ConflictException("Evidence review is not switched on.");
    const row = await tx.evidence.findFirst({
      where: { id: evidenceId, status: { in: [...WAITING] } },
      include: evidenceParts,
    });
    const submitted = !!row?.versions.some((v) => v.submittedAt);
    const access = { ownsBusiness: false, versionSubmitted: submitted };
    if (!row || !canReadEvidence(user, access, true))
      throw new NotFoundException();
    if (row.submittedBy === user.userId)
      throw new ForbiddenException(
        "You submitted this, so someone else must review it.",
      );
    return row;
  }

  private async decide(
    tx: Tx,
    user: CurrentUser,
    row: EvidenceRow,
    status: "Accepted" | "Returned",
    comment: string,
  ) {
    const { count } = await tx.evidence.updateMany({
      where: { id: row.id, status: { in: [...WAITING] } },
      data: { status },
    });
    if (!count) throw new ConflictException("Someone else just decided it.");
    await tx.reviewDecision.create({
      data: {
        createdBy: user.userId,
        isDemo: true,
        targetType: "evidence",
        targetId: row.id,
        submitterId: row.submittedBy!,
        reviewerId: user.userId,
        decision: status === "Accepted" ? "approved" : "returned",
        comment,
      },
    });
    await this.log(tx, user, row, status);
  }

  // The newest published wording of the requirement this evidence is for.
  private async requirement(tx: Tx, row: EvidenceRow) {
    const item = await tx.checklistItem.findUniqueOrThrow({
      where: { id: row.checklistItemId },
    });
    const revision = await tx.requirementRevision.findFirstOrThrow({
      where: {
        requirementId: item.requirementId,
        version: { publishedAt: { not: null } },
      },
      orderBy: { version: { versionNo: "desc" } },
      include: revisionParts,
    });
    return { revision, retired: !!revision.requirement.retiredAt };
  }

  private async describe(tx: Tx, user: CurrentUser, row: EvidenceRow) {
    const [view] = await evidenceViews(tx, [row]);
    const { revision } = await this.requirement(tx, row);
    const versions = new Set(
      row.versions.filter((v) => v.submittedAt).map((v) => v.id),
    );
    return {
      evidence: {
        ...view,
        versions: view.versions.filter((v) => versions.has(v.id)),
        history: view.history.filter((h) => SHARED.test(h.text)),
      },
      businessName: await this.businesses.nameOf(row.businessId),
      requirementTitle: revision.title,
      own: row.submittedBy === user.userId,
    };
  }

  private log(tx: Tx, user: CurrentUser, row: EvidenceRow, action: string) {
    return this.audit.record(tx, {
      actorId: user.userId,
      role: "COMPLIANCE_REVIEWER",
      action,
      entityType: "evidence",
      entityId: row.id,
      label: row.title,
      businessId: row.businessId,
    });
  }
}
