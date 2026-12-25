import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { PrismaService } from "../../database/prisma.service.js";
import { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../audit/audit.service.js";
import type { CurrentUser } from "../auth/current-user.js";
import type { UploadedFileData } from "../files/file-check.js";
import { FileStorage } from "../files/file-storage.js";
import { forgetUnusedFile, withStoredFile } from "../files/stored-file.js";
import { copyRequirements } from "../requirements/publication.js";
import { draftViews } from "../requirements/requirement.views.js";
import {
  structureError,
  type ProvisionInput,
  type SourceDetails,
} from "./source.schemas.js";
import {
  addHistory,
  provisionViews,
  sourceView,
  sourceViews,
  versionViews,
} from "./source.views.js";
import {
  changeVersion,
  EDITABLE,
  findVersion,
  reviseVersion,
} from "./version-change.js";

const columns = (details: SourceDetails) => ({
  ...details,
  enactmentDate: details.enactmentDate ? new Date(details.enactmentDate) : null,
  effectiveDate: new Date(details.effectiveDate),
});

@Injectable()
export class CuratorSourcesService {
  constructor(
    private readonly db: PrismaService,
    private readonly audit: AuditService,
    private readonly storage: FileStorage,
  ) {}

  async list() {
    const sources = await sourceViews(
      this.db,
      await this.db.legalSource.findMany({ orderBy: { createdAt: "asc" } }),
    );
    const versions = await versionViews(
      this.db,
      await this.db.sourceVersion.findMany({ orderBy: { versionNo: "desc" } }),
    );
    return sources.map((source) => ({
      source,
      versions: versions.filter((v) => v.sourceId === source.id),
    }));
  }

  async get(sourceId: string) {
    const row = await this.db.legalSource.findUnique({
      where: { id: sourceId },
      include: { versions: { orderBy: { versionNo: "desc" } } },
    });
    if (!row) throw new NotFoundException();
    const { versions, ...source } = row;
    return {
      source: await sourceView(this.db, source),
      versions: await versionViews(this.db, versions),
      provisions: await provisionViews(
        this.db,
        versions.map((v) => v.id),
      ),
      requirements: await draftViews(
        this.db,
        versions.map((v) => v.id),
      ),
    };
  }

  create(
    user: CurrentUser,
    details: SourceDetails,
    file: UploadedFileData | undefined,
  ) {
    return this.upload(user, file, async (tx, fileId) => {
      // Everything is demo content until official sources are confirmed (D12).
      const made = { createdBy: user.userId, isDemo: true };
      const source = await tx.legalSource.create({
        data: { ...columns(details), ...made },
      });
      const version = await tx.sourceVersion.create({
        data: {
          ...made,
          sourceId: source.id,
          versionNo: 1,
          effectiveFrom: source.effectiveDate,
          fileId,
        },
      });
      await addHistory(tx, version.id, "Draft created");
      await this.logFile(tx, user, version.id);
      return sourceView(tx, source);
    });
  }

  update(sourceId: string, details: SourceDetails) {
    return this.db.$transaction(async (tx) => {
      const versions = await tx.sourceVersion.findMany({
        where: { sourceId },
        orderBy: { versionNo: "desc" },
      });
      if (!versions.length) throw new NotFoundException();
      if (versions.some((v) => v.publishedAt))
        throw new ConflictException(
          "A published source's details cannot be changed.",
        );
      const data = columns(details);
      await reviseVersion(tx, versions[0].id, "Details edited", {
        effectiveFrom: data.effectiveDate,
      });
      const source = await tx.legalSource.update({
        where: { id: sourceId },
        data,
      });
      return sourceView(tx, source);
    });
  }

  async saveProvisions(
    user: CurrentUser,
    versionId: string,
    next: ProvisionInput[],
  ) {
    const problem = structureError(next);
    if (problem) throw new BadRequestException(problem);
    await this.db.$transaction(
      async (tx) => {
        // First, so the version cannot be submitted while we change it.
        await reviseVersion(tx, versionId, "Structure saved");
        await this.replaceProvisions(tx, user, versionId, next);
      },
      { timeout: 30_000 },
    );
  }

  // Replaces the official PDF of a draft.
  async saveFile(
    user: CurrentUser,
    versionId: string,
    file: UploadedFileData | undefined,
  ) {
    const unused = await this.upload(user, file, async (tx, fileId, name) => {
      await reviseVersion(tx, versionId, `Official file: ${name}`);
      const { fileId: previous } = await findVersion(tx, versionId);
      await tx.sourceVersion.update({
        where: { id: versionId },
        data: { fileId },
      });
      await this.logFile(tx, user, versionId);
      return forgetUnusedFile(tx, previous);
    });
    if (unused) await this.storage.delete(unused);
  }

  async submit(user: CurrentUser, versionId: string) {
    await this.db.$transaction(async (tx) => {
      await changeVersion(tx, versionId, [...EDITABLE], {
        status: "Submitted",
        submittedBy: user.userId,
        // An earlier administrator may be the one submitting now.
        reviewedBy: null,
      });
      const rows = await tx.provision.findMany({ where: { versionId } });
      const sections = rows.filter((p) => p.kind === "section");
      const miscited = await tx.requirementCitation.count({
        where: { provision: { versionId, kind: { not: "section" } } },
      });
      const { fileId } = await findVersion(tx, versionId);
      const problem =
        (fileId ? null : "Upload the official PDF before submitting.") ??
        (miscited
          ? "A requirement cites something that is not a section."
          : null) ??
        structureError(rows as ProvisionInput[]) ??
        (sections.length === 0
          ? "Add at least one section before submitting."
          : sections.some((p) => !p.text.trim())
            ? "Every section needs its official text."
            : null);
      // Throwing undoes the status change.
      if (problem) throw new BadRequestException(problem);
      const version = await findVersion(tx, versionId);
      await addHistory(
        tx,
        versionId,
        `Submitted for review (revision ${version.revision})`,
      );
      await this.log(tx, user, version, "Submitted", "Draft");
    });
  }

  async withdraw(user: CurrentUser, versionId: string) {
    await this.db.$transaction(async (tx) => {
      await changeVersion(tx, versionId, ["Submitted"], {
        status: "Draft",
        submittedBy: null,
      });
      await addHistory(tx, versionId, "Withdrawn by curator");
      const version = await findVersion(tx, versionId);
      await this.log(tx, user, version, "Withdrawn", "Submitted");
    });
  }

  // Starts an amendment. The published version stays live and untouched.
  async newVersion(user: CurrentUser, sourceId: string) {
    try {
      return await this.db.$transaction(async (tx) => {
        const source = await tx.legalSource.findUnique({
          where: { id: sourceId },
          include: { versions: { orderBy: { versionNo: "desc" } } },
        });
        if (!source) throw new NotFoundException();
        const live = source.versions.find((v) => v.status === "Published");
        if (!live)
          throw new ConflictException(
            "There is no published version to amend.",
          );
        const open = [
          "Draft",
          "Submitted",
          "In_review",
          "Approved",
          "Returned",
        ];
        if (source.versions.some((v) => open.includes(v.status)))
          throw new ConflictException("An unpublished version already exists.");
        const made = { createdBy: user.userId, isDemo: true };
        const version = await tx.sourceVersion.create({
          data: {
            ...made,
            sourceId,
            versionNo: source.versions[0].versionNo + 1,
            effectiveFrom: source.effectiveDate,
          },
        });
        const old = await tx.provision.findMany({
          where: { versionId: live.id },
          orderBy: { order: "asc" },
        });
        const ids = new Map(old.map((p) => [p.id, randomUUID()]));
        // Parts first: sections point at them.
        for (const p of [...old].sort(
          (a, b) => Number(!!a.parentId) - Number(!!b.parentId),
        )) {
          await tx.provision.create({
            data: {
              ...made,
              id: ids.get(p.id),
              versionId: version.id,
              parentId: p.parentId && ids.get(p.parentId),
              kind: p.kind,
              number: p.number,
              heading: p.heading,
              text: p.text,
              order: p.order,
            },
          });
        }
        await copyRequirements(tx, live.id, version.id, ids, user.userId);
        await addHistory(
          tx,
          version.id,
          `Started from version ${live.versionNo}`,
        );
        return { versionId: version.id };
      });
    } catch (error) {
      // Two people pressed the button at once: the version number is unique.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      )
        throw new ConflictException("An unpublished version already exists.");
      throw error;
    }
  }

  private upload<T>(
    user: CurrentUser,
    file: UploadedFileData | undefined,
    work: (
      tx: Prisma.TransactionClient,
      fileId: string,
      name: string,
    ) => Promise<T>,
  ) {
    const files = { db: this.db, storage: this.storage };
    return withStoredFile(files, user.userId, file, ["pdf"], work);
  }

  private async logFile(
    tx: Prisma.TransactionClient,
    user: CurrentUser,
    versionId: string,
  ) {
    const version = await findVersion(tx, versionId);
    await this.audit.record(tx, {
      actorId: user.userId,
      role: "CURATOR",
      action: "Official file uploaded",
      entityType: "source_version",
      entityId: versionId,
      label: `${version.source.title}, version ${version.versionNo}`,
    });
  }

  private async replaceProvisions(
    tx: Prisma.TransactionClient,
    user: CurrentUser,
    versionId: string,
    next: ProvisionInput[],
  ) {
    const existing = await tx.provision.findMany({
      where: { versionId },
      select: { id: true },
    });
    const mine = new Set(existing.map((p) => p.id));
    // An id that is not in this version is a new entry and gets our own id.
    const ids = new Map(
      next.map((p) => [p.id, mine.has(p.id) ? p.id : randomUUID()]),
    );
    const removed = [...mine].filter((id) => !ids.has(id));
    const cited =
      (await tx.requirementCitation.count({
        where: { provisionId: { in: removed } },
      })) +
      (await tx.requirementRevision.count({
        where: { dateProvisionId: { in: removed } },
      }));
    if (cited)
      throw new ConflictException(
        "A requirement still cites a section you removed.",
      );
    await tx.provision.updateMany({
      where: { versionId },
      data: { parentId: null },
    });
    await tx.provision.deleteMany({ where: { id: { in: removed } } });
    // Parts first: sections point at them.
    const ordered = next
      .map((p, order) => ({ ...p, order }))
      .sort((a, b) => Number(a.kind !== "part") - Number(b.kind !== "part"));
    for (const p of ordered) {
      const data = {
        parentId: p.parentId && ids.get(p.parentId),
        kind: p.kind,
        number: p.number,
        heading: p.heading,
        text: p.text,
        order: p.order,
      };
      if (mine.has(p.id))
        await tx.provision.update({ where: { id: p.id }, data });
      else
        await tx.provision.create({
          data: {
            ...data,
            id: ids.get(p.id),
            versionId,
            createdBy: user.userId,
            isDemo: true,
          },
        });
    }
  }

  private log(
    tx: Prisma.TransactionClient,
    user: CurrentUser,
    version: Awaited<ReturnType<typeof findVersion>>,
    action: "Submitted" | "Withdrawn",
    from: string,
  ) {
    return this.audit.record(tx, {
      actorId: user.userId,
      role: "CURATOR",
      action,
      entityType: "source_version",
      entityId: version.id,
      label: `${version.source.title}, version ${version.versionNo}`,
      before: { status: from },
      after: { status: version.status, revision: version.revision },
    });
  }
}
