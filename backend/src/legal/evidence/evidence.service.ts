import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../audit/audit.service.js";
import type { CurrentUser } from "../auth/current-user.js";
import { ChecklistService } from "../checklist/checklist.service.js";
import { unlinkEvidence } from "../deadlines/links.js";
import type { UploadedFileData } from "../files/file-check.js";
import { FileLinks } from "../files/file-links.js";
import { FileStorage } from "../files/file-storage.js";
import { withStoredFile } from "../files/stored-file.js";
import type { EvidenceDetails } from "./evidence.schemas.js";
import {
  evidenceParts,
  evidenceViews,
  noteEvidence,
  noteItem,
  type EvidenceRow,
} from "./evidence.views.js";

type Tx = Prisma.TransactionClient;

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

    return this.upload(user, file, async (tx, fileId, name) => {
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
      await this.change(tx, businessId, evidenceId, columns(details));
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
    return this.upload(user, file, async (tx, fileId, name) => {
      await this.change(tx, businessId, evidenceId, { updatedAt: new Date() });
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

  async remove(user: CurrentUser, businessId: string, evidenceId: string) {
    const keys = await this.db.$transaction(async (tx) => {
      // Locks the row, so two deletes cannot both run.
      await this.change(tx, businessId, evidenceId, { updatedAt: new Date() });
      const row = await this.find(tx, businessId, evidenceId);
      await unlinkEvidence(tx, businessId, evidenceId);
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

  private checkRule(rules: { id: string }[], ruleId: string) {
    if (!rules.some((r) => r.id === ruleId))
      throw new BadRequestException(
        "Choose one of this requirement's evidence rules.",
      );
  }

  private version(user: CurrentUser) {
    return { createdBy: user.userId, isDemo: true };
  }

  private upload<T>(
    user: CurrentUser,
    file: UploadedFileData | undefined,
    work: (tx: Tx, fileId: string, name: string) => Promise<T>,
  ) {
    const files = { db: this.db, storage: this.storage };
    const types = ["pdf", "jpg", "png", "docx"] as const;
    return withStoredFile(files, user.userId, file, [...types], work);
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

  // Changes it only if it exists in this business, in one statement.
  private async change(
    tx: Tx,
    businessId: string,
    evidenceId: string,
    data: Prisma.EvidenceUpdateManyMutationInput,
  ) {
    const { count } = await tx.evidence.updateMany({
      where: { id: evidenceId, businessId },
      data,
    });
    if (!count) throw new NotFoundException();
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
