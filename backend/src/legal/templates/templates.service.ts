import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service.js";
import { Prisma, type VersionStatus } from "../../generated/prisma/client.js";
import { AuditService } from "../audit/audit.service.js";
import type { CurrentUser, Role } from "../auth/current-user.js";
import { todayInSriLanka } from "../common/dates.js";
import type { UploadedFileData } from "../files/file-check.js";
import { FileLinks } from "../files/file-links.js";
import { FileStorage } from "../files/file-storage.js";
import { forgetUnusedFile, withStoredFile } from "../files/stored-file.js";
import { statusText } from "../sources/source.views.js";
import type { TemplateDetails } from "./template.schemas.js";
import {
  publicTemplateView,
  templateParts,
  templateView,
  type TemplateRow,
} from "./template.views.js";

type Tx = Prisma.TransactionClient;

const EDITABLE: VersionStatus[] = ["Draft", "Returned"];
const today = () => new Date(todayInSriLanka());

@Injectable()
export class TemplatesService {
  constructor(
    private readonly db: PrismaService,
    private readonly audit: AuditService,
    private readonly storage: FileStorage,
    private readonly links: FileLinks,
  ) {}

  // ---- Curator ----

  async list() {
    const rows = await this.db.templateVersion.findMany({
      include: templateParts,
      orderBy: [{ title: "asc" }, { versionNo: "desc" }],
    });
    return rows.map(templateView);
  }

  create(
    user: CurrentUser,
    details: TemplateDetails,
    file: UploadedFileData | undefined,
  ) {
    return this.upload(user, file, async (tx, fileId) => {
      await this.checkLinks(tx, details);
      const made = { createdBy: user.userId, isDemo: true };
      const template = await tx.documentTemplate.create({
        data: { ...made, sourceId: details.sourceId },
      });
      const row = await tx.templateVersion.create({
        data: {
          ...made,
          templateId: template.id,
          versionNo: 1,
          versionDate: today(),
          title: details.title,
          businessTypes: details.businessTypes,
          fileId,
          requirements: {
            connect: details.requirementIds.map((id) => ({ id })),
          },
        },
      });
      await this.log(tx, user, "CURATOR", "Created", row.id);
      return this.view(tx, row.id);
    });
  }

  // Draft or Returned only. Without a file the current one is kept.
  async update(
    user: CurrentUser,
    id: string,
    details: TemplateDetails,
    file: UploadedFileData | undefined,
  ) {
    const change = async (tx: Tx, fileId?: string) => {
      await this.change(tx, id, EDITABLE, { versionDate: today() });
      const row = await this.find(tx, id);
      await this.checkLinks(tx, details);
      if (details.sourceId !== row.template.sourceId) {
        if (row.template.versions.length > 1)
          throw new ConflictException("A published template keeps its source.");
        await tx.documentTemplate.update({
          where: { id: row.templateId },
          data: { sourceId: details.sourceId },
        });
      }
      await tx.templateVersion.update({
        where: { id },
        data: {
          title: details.title,
          businessTypes: details.businessTypes,
          ...(fileId ? { fileId } : {}),
          requirements: {
            set: details.requirementIds.map((r) => ({ id: r })),
          },
        },
      });
      await this.log(tx, user, "CURATOR", "Edited", id);
      const unused = fileId ? await forgetUnusedFile(tx, row.fileId) : null;
      return { view: await this.view(tx, id), unused };
    };
    const done = file
      ? await this.upload(user, file, (tx, fileId) => change(tx, fileId))
      : await this.db.$transaction((tx) => change(tx));
    if (done.unused) await this.storage.delete(done.unused);
    return done.view;
  }

  // The published one stays visible until this replaces it.
  async newVersion(user: CurrentUser, id: string) {
    try {
      return await this.db.$transaction(async (tx) => {
        const live = await this.find(tx, id);
        if (live.status !== "Published")
          throw new ConflictException(
            "Only a published template gets a new version.",
          );
        const open = await tx.templateVersion.count({
          where: {
            templateId: live.templateId,
            status: { in: ["Draft", "Submitted", "Returned"] },
          },
        });
        if (open)
          throw new ConflictException("A new version of it already exists.");
        const last = Math.max(
          ...live.template.versions.map((v) => v.versionNo),
        );
        const row = await tx.templateVersion.create({
          data: {
            createdBy: user.userId,
            isDemo: true,
            templateId: live.templateId,
            versionNo: last + 1,
            versionDate: today(),
            title: live.title,
            businessTypes: live.businessTypes,
            fileId: live.fileId,
            requirements: {
              connect: live.requirements.map((r) => ({ id: r.id })),
            },
          },
        });
        await this.log(tx, user, "CURATOR", "New version", row.id);
        return this.view(tx, row.id);
      });
    } catch (error) {
      // Two people at once: the version number is unique.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      )
        throw new ConflictException("A new version of it already exists.");
      throw error;
    }
  }

  async submit(user: CurrentUser, id: string) {
    await this.db.$transaction(async (tx) => {
      await this.change(tx, id, EDITABLE, {
        status: "Submitted",
        submittedBy: user.userId,
        reviewedBy: null,
      });
      await this.log(tx, user, "CURATOR", "Submitted", id);
    });
  }

  async withdraw(user: CurrentUser, id: string) {
    await this.db.$transaction(async (tx) => {
      await this.change(tx, id, ["Submitted"], {
        status: "Draft",
        submittedBy: null,
      });
      await this.log(tx, user, "CURATOR", "Withdrawn", id);
    });
  }

  // ---- Administrator. Never for your own submission (D1). ----

  // Approving publishes it and supersedes the one it replaces.
  async approve(user: CurrentUser, id: string) {
    await this.db.$transaction(async (tx) => {
      const row = await this.reviewable(tx, user, id);
      // The old one first: only one version may be Published.
      await tx.templateVersion.updateMany({
        where: { templateId: row.templateId, status: "Published" },
        data: { status: "Superseded" },
      });
      await this.change(tx, id, ["Submitted"], {
        status: "Published",
        reviewedBy: user.userId,
        comment: null,
      });
      await this.decision(tx, user, row, "approved", "");
      await this.log(tx, user, "ADMIN", "Published", id);
    });
  }

  async sendBack(user: CurrentUser, id: string, comment: string) {
    await this.db.$transaction(async (tx) => {
      const row = await this.reviewable(tx, user, id);
      await this.change(tx, id, ["Submitted"], {
        status: "Returned",
        reviewedBy: user.userId,
        comment,
      });
      await this.decision(tx, user, row, "returned", comment);
      await this.log(tx, user, "ADMIN", "Returned", id);
    });
  }

  async archive(user: CurrentUser, id: string, reason: string) {
    await this.db.$transaction(async (tx) => {
      await this.reviewable(tx, user, id);
      await this.change(tx, id, ["Published"], {
        status: "Archived",
        comment: reason,
      });
      await this.log(tx, user, "ADMIN", "Archived", id);
    });
  }

  async reviewLink(id: string) {
    const row = await this.find(this.db, id);
    // An administrator never sees a draft.
    if (row.status === "Draft") throw new NotFoundException();
    return this.link(row);
  }

  // ---- Readers: published only ----

  async published(businessType: string) {
    const rows = await this.db.templateVersion.findMany({
      where: { status: "Published", businessTypes: { has: businessType } },
      include: templateParts,
      orderBy: { title: "asc" },
    });
    return rows.map(publicTemplateView);
  }

  async publishedLink(id: string, businessType: string) {
    const row = await this.db.templateVersion.findFirst({
      where: {
        id,
        status: "Published",
        businessTypes: { has: businessType },
      },
      include: templateParts,
    });
    if (!row) throw new NotFoundException();
    return this.link(row);
  }

  // ---- Shared ----

  private async link(row: TemplateRow) {
    // Seeded demo rows have no contents.
    if (!(await this.storage.read(row.file.storageKey)))
      throw new NotFoundException();
    return this.links.create(row.fileId);
  }

  private upload<T>(
    user: CurrentUser,
    file: UploadedFileData | undefined,
    work: (tx: Tx, fileId: string) => Promise<T>,
  ) {
    const files = { db: this.db, storage: this.storage };
    return withStoredFile(
      files,
      user.userId,
      file,
      ["pdf", "docx", "txt"],
      work,
    );
  }

  private async checkLinks(tx: Tx, details: TemplateDetails) {
    const source = await tx.legalSource.count({
      where: { id: details.sourceId },
    });
    if (!source) throw new BadRequestException("Choose a source.");
    const ids = [...new Set(details.requirementIds)];
    const found = await tx.legalRequirement.count({
      where: {
        id: { in: ids },
        retiredAt: null,
        revisions: { some: { version: { status: "Published" } } },
      },
    });
    if (found !== ids.length)
      throw new BadRequestException("Choose published requirements only.");
  }

  private async find(db: Tx, id: string) {
    const row = await db.templateVersion.findUnique({
      where: { id },
      include: templateParts,
    });
    if (!row) throw new NotFoundException();
    return row;
  }

  private async view(tx: Tx, id: string) {
    return templateView(await this.find(tx, id));
  }

  private async reviewable(tx: Tx, user: CurrentUser, id: string) {
    const row = await this.find(tx, id);
    if (row.status === "Draft") throw new NotFoundException();
    if (row.submittedBy === user.userId)
      throw new ForbiddenException(
        "You submitted this, so someone else must review it.",
      );
    return row;
  }

  // Changes it only if it is still in one of the expected states.
  private async change(
    tx: Tx,
    id: string,
    from: VersionStatus[],
    data: Prisma.TemplateVersionUpdateManyMutationInput,
  ) {
    const { count } = await tx.templateVersion.updateMany({
      where: { id, status: { in: from } },
      data,
    });
    if (count) return;
    const { status } = await this.find(tx, id);
    throw new ConflictException(`This template is ${statusText(status)}.`);
  }

  private async decision(
    tx: Tx,
    user: CurrentUser,
    row: TemplateRow,
    decision: "approved" | "returned",
    comment: string,
  ) {
    await tx.reviewDecision.create({
      data: {
        createdBy: user.userId,
        isDemo: true,
        targetType: "template",
        targetId: row.id,
        submitterId: row.submittedBy!,
        reviewerId: user.userId,
        decision,
        comment,
      },
    });
  }

  private async log(
    tx: Tx,
    user: CurrentUser,
    role: Role,
    action: string,
    id: string,
  ) {
    const row = await this.find(tx, id);
    await this.audit.record(tx, {
      actorId: user.userId,
      role,
      action,
      entityType: "template",
      entityId: id,
      label: `${row.title}, version ${row.versionNo}`,
      after: { status: statusText(row.status) },
    });
  }
}
