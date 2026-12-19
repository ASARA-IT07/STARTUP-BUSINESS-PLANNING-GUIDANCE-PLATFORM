import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { createHash } from "node:crypto";
import { ENV } from "../../config/config.module.js";
import type { Env } from "../../config/env.js";
import { PrismaService } from "../../database/prisma.service.js";
import type { EvidenceStatus, Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../audit/audit.service.js";
import type { CurrentUser } from "../auth/current-user.js";
import { ChecklistService } from "../checklist/checklist.service.js";
import { checkFile, MIME, type UploadedFileData } from "../files/file-check.js";
import { FileLinks } from "../files/file-links.js";
import { FileStorage } from "../files/file-storage.js";
import { statusText } from "../sources/source.views.js";
import type { EvidenceDetails } from "./evidence.schemas.js";
import {
  evidenceParts,
  evidenceViews,
  noteEvidence,
  noteItem,
  type EvidenceRow,
} from "./evidence.views.js";

type Tx = Prisma.TransactionClient;

const CHANGEABLE: EvidenceStatus[] = ["Draft", "Returned"];

const columns = ({ ruleId, ...details }: EvidenceDetails) => ({
  ...details,
  ruleKey: ruleId,
  issueDate: details.issueDate ? new Date(details.issueDate) : null,
  expiryDate: details.expiryDate ? new Date(details.expiryDate) : null,
});

// The owner's side. Nothing here ever completes a requirement (D3). Every
// lookup uses both the id and the business.
@Injectable()
export class EvidenceService {
  constructor(
    private readonly db: PrismaService,
    private readonly audit: AuditService,
    private readonly checklist: ChecklistService,
    private readonly storage: FileStorage,
    private readonly links: FileLinks,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async list(businessId: string) {
    const rows = await this.db.evidence.findMany({
      where: { businessId },
      include: evidenceParts,
      orderBy: { createdAt: "asc" },
    });
    return evidenceViews(this.db, rows);
  }

  async get(businessId: string, evidenceId: string) {
    const row = await this.find(this.db, businessId, evidenceId);
    return (await evidenceViews(this.db, [row]))[0];
  }

  async create(
    user: CurrentUser,
    businessId: string,
    requirementId: string,
    details: EvidenceDetails,
    file: UploadedFileData | undefined,
  ) {
    const { item, requirement } = await this.checklist.get(
      user,
      businessId,
      requirementId,
    );
    if (
      requirement.status !== "Published" ||
      item.applicability !== "applies" ||
      !requirement.evidenceRules.length
    )
      throw new ConflictException("This requirement does not take evidence.");
    this.checkRule(requirement.evidenceRules, details.ruleId);

    return this.withStoredFile(user, file, async (tx, fileId, name) => {
      const made = { createdBy: user.userId, isDemo: true, businessId };
      const evidence = await tx.evidence.create({
        data: {
          ...made,
          ...columns(details),
          checklistItemId: item.id,
          versions: { create: { ...this.version(user), fileId, versionNo: 1 } },
        },
      });
      await this.record(tx, user, evidence, `Uploaded ${name}`);
      return this.view(tx, businessId, evidence.id);
    });
  }

  async update(
    user: CurrentUser,
    businessId: string,
    evidenceId: string,
    details: EvidenceDetails,
  ) {
    const row = await this.find(this.db, businessId, evidenceId);
    const item = await this.db.checklistItem.findUniqueOrThrow({
      where: { id: row.checklistItemId },
    });
    const { requirement } = await this.checklist.get(
      user,
      businessId,
      item.requirementId,
    );
    this.checkRule(requirement.evidenceRules, details.ruleId);
    return this.db.$transaction(async (tx) => {
      await this.change(tx, businessId, evidenceId, CHANGEABLE, {
        ...columns(details),
      });
      await this.record(tx, user, row, "Details edited");
      return this.view(tx, businessId, evidenceId);
    });
  }

  // Adds a version and keeps the older ones.
  async replaceFile(
    user: CurrentUser,
    businessId: string,
    evidenceId: string,
    file: UploadedFileData | undefined,
  ) {
    const row = await this.find(this.db, businessId, evidenceId);
    return this.withStoredFile(user, file, async (tx, fileId, name) => {
      await this.change(tx, businessId, evidenceId, CHANGEABLE, {
        status: "Draft",
      });
      const count = await tx.evidenceVersion.count({ where: { evidenceId } });
      await tx.evidenceVersion.create({
        data: {
          ...this.version(user),
          businessId,
          evidenceId,
          fileId,
          versionNo: count + 1,
        },
      });
      await this.record(tx, user, row, `File replaced with ${name}`);
      return this.view(tx, businessId, evidenceId);
    });
  }

  // Only evidence that was never sent for review.
  async remove(user: CurrentUser, businessId: string, evidenceId: string) {
    const keys = await this.db.$transaction(async (tx) => {
      // Locks the row, so it cannot be submitted while we delete it.
      await this.change(tx, businessId, evidenceId, CHANGEABLE, {
        updatedAt: new Date(),
      });
      const row = await this.find(tx, businessId, evidenceId);
      if (row.versions.some((v) => v.submittedAt))
        throw new ConflictException("Submitted evidence cannot be deleted.");
      await tx.evidence.delete({ where: { id: evidenceId } });
      await tx.storedFile.deleteMany({
        where: { id: { in: row.versions.map((v) => v.fileId) } },
      });
      await noteItem(tx, row, `Evidence deleted: ${row.title}`);
      await this.log(tx, user, row, "Deleted");
      return row.versions.map((v) => v.file.storageKey);
    });
    // After the database has agreed, so a failure cannot lose a file.
    for (const key of keys) await this.storage.delete(key);
  }

  async submit(user: CurrentUser, businessId: string, evidenceId: string) {
    this.needsReview();
    return this.db.$transaction(async (tx) => {
      await this.change(tx, businessId, evidenceId, ["Draft"], {
        status: "Submitted",
        submittedBy: user.userId,
      });
      const row = await this.find(tx, businessId, evidenceId);
      await tx.evidenceVersion.update({
        where: { id: row.versions.at(-1)!.id },
        data: { submittedAt: new Date() },
      });
      await this.record(tx, user, row, "Submitted for review");
      await noteItem(
        tx,
        row,
        `Evidence submitted: ${row.title}`,
        "Under_review",
      );
      return this.view(tx, businessId, evidenceId);
    });
  }

  async withdraw(user: CurrentUser, businessId: string, evidenceId: string) {
    this.needsReview();
    return this.db.$transaction(async (tx) => {
      await this.change(tx, businessId, evidenceId, ["Submitted"], {
        status: "Draft",
        submittedBy: null,
      });
      const row = await this.find(tx, businessId, evidenceId);
      // Withdrawn before review, so it counts as never submitted.
      await tx.evidenceVersion.update({
        where: { id: row.versions.at(-1)!.id },
        data: { submittedAt: null },
      });
      await this.record(tx, user, row, "Withdrawn by owner");
      const waiting = await tx.evidence.count({
        where: {
          checklistItemId: row.checklistItemId,
          status: { in: ["Submitted", "Under_review"] },
        },
      });
      await noteItem(
        tx,
        row,
        `Evidence withdrawn: ${row.title}`,
        waiting ? undefined : "Evidence_required",
      );
      return this.view(tx, businessId, evidenceId);
    });
  }

  async fileLink(
    user: CurrentUser,
    businessId: string,
    evidenceId: string,
    versionId: string,
  ) {
    const row = await this.find(this.db, businessId, evidenceId);
    const version = row.versions.find((v) => v.id === versionId);
    // Seeded demo rows have no contents.
    if (!version || !(await this.storage.read(version.file.storageKey)))
      throw new NotFoundException();
    await this.db.$transaction((tx) =>
      this.log(tx, user, row, "File opened by owner"),
    );
    return this.links.create(version.fileId);
  }

  private needsReview() {
    if (this.env.EVIDENCE_REVIEW !== "on")
      throw new ConflictException("Evidence review is not switched on.");
  }

  private checkRule(rules: { id: string }[], ruleId: string) {
    if (!rules.some((r) => r.id === ruleId))
      throw new BadRequestException(
        "Choose one of this requirement's evidence rules.",
      );
  }

  private version(user: CurrentUser) {
    return { createdBy: user.userId, isDemo: true };
  }

  // Checks and saves the file, then runs the database work. If that fails, the
  // saved file is removed again.
  private async withStoredFile<T>(
    user: CurrentUser,
    file: UploadedFileData | undefined,
    work: (tx: Tx, fileId: string, name: string) => Promise<T>,
  ) {
    const checked = checkFile(file, ["pdf", "jpg", "png", "docx"]);
    if ("error" in checked) throw new BadRequestException(checked.error);
    const data = file!.buffer;
    const storageKey = await this.storage.save(data);
    try {
      return await this.db.$transaction(async (tx) => {
        const stored = await tx.storedFile.create({
          data: {
            createdBy: user.userId,
            isDemo: true,
            storageKey,
            originalName: checked.name,
            mimeType: MIME[checked.type],
            sizeBytes: data.length,
            sha256: createHash("sha256").update(data).digest("hex"),
          },
        });
        return work(tx, stored.id, checked.name);
      });
    } catch (error) {
      await this.storage.delete(storageKey);
      throw error;
    }
  }

  private async find(
    db: Tx,
    businessId: string,
    evidenceId: string,
  ): Promise<EvidenceRow> {
    const row = await db.evidence.findFirst({
      where: { id: evidenceId, businessId },
      include: evidenceParts,
    });
    if (!row) throw new NotFoundException();
    return row;
  }

  private async view(tx: Tx, businessId: string, evidenceId: string) {
    const row = await this.find(tx, businessId, evidenceId);
    return (await evidenceViews(tx, [row]))[0];
  }

  // Changes it only if it is still in one of the expected states.
  private async change(
    tx: Tx,
    businessId: string,
    evidenceId: string,
    from: EvidenceStatus[],
    data: Prisma.EvidenceUpdateManyMutationInput,
  ) {
    const { count } = await tx.evidence.updateMany({
      where: { id: evidenceId, businessId, status: { in: from } },
      data,
    });
    if (count) return;
    const { status } = await this.find(tx, businessId, evidenceId);
    throw new ConflictException(`This evidence is ${statusText(status)}.`);
  }

  private async record(
    tx: Tx,
    user: CurrentUser,
    evidence: { id: string; businessId: string; title: string },
    text: string,
  ) {
    await noteEvidence(tx, evidence, text);
    await this.log(tx, user, evidence, text);
  }

  private log(
    tx: Tx,
    user: CurrentUser,
    evidence: { id: string; businessId: string; title: string },
    action: string,
  ) {
    return this.audit.record(tx, {
      actorId: user.userId,
      role: "OWNER",
      action,
      entityType: "evidence",
      entityId: evidence.id,
      label: evidence.title,
      businessId: evidence.businessId,
    });
  }
}
