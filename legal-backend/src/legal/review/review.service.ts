import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service.js";
import type { Prisma, VersionStatus } from "../../generated/prisma/client.js";
import { AuditService } from "../audit/audit.service.js";
import { Embedder } from "../assistant/embedder.js";
import { IndexQueue } from "../assistant/index-queue.js";
import { indexVersion, retirePassages } from "../assistant/indexing.js";
import type { CurrentUser } from "../auth/current-user.js";
import { todayInSriLanka } from "../common/dates.js";
import { FileLinks } from "../files/file-links.js";
import { FileStorage } from "../files/file-storage.js";
import { applyArchive, applyPublication } from "../requirements/publication.js";
import { draftViews } from "../requirements/requirement.views.js";
import {
  addHistory,
  provisionViews,
  sourceView,
  statusText,
  versionViews,
} from "../sources/source.views.js";
import { changeVersion, findVersion } from "../sources/version-change.js";
import { templateParts, templateView } from "../templates/template.views.js";
import type { PublishChoice } from "./review.schemas.js";

type Version = Awaited<ReturnType<typeof findVersion>>;

// Every decision is refused for the person who submitted the version (D1). The
// database refuses it too.
function notOwn(user: CurrentUser, version: Version) {
  if (version.submittedBy === user.userId)
    throw new ForbiddenException(
      "You submitted this, so someone else must review it.",
    );
}

@Injectable()
export class ReviewService {
  constructor(
    private readonly db: PrismaService,
    private readonly audit: AuditService,
    private readonly storage: FileStorage,
    private readonly links: FileLinks,
    private readonly embedder: Embedder,
    private readonly indexing: IndexQueue,
  ) {}

  async queue(user: CurrentUser) {
    const rows = await this.db.sourceVersion.findMany({
      where: {
        status: { in: ["Submitted", "In_review", "Approved", "Published"] },
      },
      include: { source: true },
      orderBy: { updatedAt: "asc" },
    });
    const queued = await this.queued(user, rows);
    return {
      waiting: queued.filter((q) => q.version.status !== "Published"),
      published: queued.filter((q) => q.version.status === "Published"),
      templates: await this.templates(user, "Submitted"),
      publishedTemplates: await this.templates(user, "Published"),
    };
  }

  // A link to the official PDF, to compare with the typed text.
  async fileLink(versionId: string) {
    const version = await this.db.sourceVersion.findUnique({
      where: { id: versionId },
      include: { file: true },
    });
    // An administrator never sees a draft. Seeded demo rows have no contents.
    if (
      !version?.file ||
      version.status === "Draft" ||
      !(await this.storage.read(version.file.storageKey))
    )
      throw new NotFoundException();
    return this.links.create(version.file.id);
  }

  private async templates(
    user: CurrentUser,
    status: "Submitted" | "Published",
  ) {
    const rows = await this.db.templateVersion.findMany({
      where: { status },
      include: templateParts,
      orderBy: { updatedAt: "asc" },
    });
    return rows.map((row) => ({
      template: templateView(row),
      own: row.submittedBy === user.userId,
    }));
  }

  async detail(user: CurrentUser, versionId: string) {
    const row = await findVersion(this.db, versionId);
    // An administrator never sees a draft.
    if (row.status === "Draft") throw new NotFoundException();
    const live = await this.db.sourceVersion.findFirst({
      where: {
        sourceId: row.sourceId,
        status: "Published",
        id: { not: versionId },
      },
    });
    const [queued] = await this.queued(user, [row]);
    return {
      ...queued,
      provisions: await provisionViews(this.db, [versionId]),
      requirements: await draftViews(this.db, [versionId]),
      live: live && {
        version: (await versionViews(this.db, [live]))[0],
        provisions: await provisionViews(this.db, [live.id]),
      },
    };
  }

  // Does nothing unless there is a review to start.
  async start(user: CurrentUser, versionId: string) {
    await this.db.$transaction(async (tx) => {
      const version = await findVersion(tx, versionId);
      if (version.status === "Draft") throw new NotFoundException();
      if (version.status !== "Submitted") return;
      if (version.submittedBy === user.userId) return;
      await this.decide(tx, user, version, ["Submitted"], {
        status: "In_review",
        action: "Review started",
      });
    });
  }

  async approve(user: CurrentUser, versionId: string) {
    await this.db.$transaction(async (tx) => {
      const version = await findVersion(tx, versionId);
      notOwn(user, version);
      await this.decide(tx, user, version, ["In_review"], {
        status: "Approved",
        action: "Approved",
        data: { reviewedBy: user.userId, comment: null },
      });
      await this.decision(tx, user, version, "approved", "");
    });
  }

  async sendBack(user: CurrentUser, versionId: string, comment: string) {
    await this.db.$transaction(async (tx) => {
      const version = await findVersion(tx, versionId);
      notOwn(user, version);
      await this.decide(tx, user, version, ["In_review", "Approved"], {
        status: "Returned",
        action: "Returned",
        note: `Returned: ${comment}`,
        data: { reviewedBy: user.userId, comment },
      });
      await this.decision(tx, user, version, "returned", comment);
    });
  }

  async publish(
    user: CurrentUser,
    versionId: string,
    { effectiveFrom, previous }: PublishChoice,
  ) {
    if (effectiveFrom > todayInSriLanka())
      throw new BadRequestException(
        "The effective-from date cannot be in the future.",
      );
    const from = new Date(effectiveFrom);
    // One transaction: if any step fails, the old version stays published.
    await this.db.$transaction(async (tx) => {
      const version = await findVersion(tx, versionId);
      notOwn(user, version);
      // The old one first: only one version of a source may be Published.
      const old = await tx.sourceVersion.findFirst({
        where: {
          sourceId: version.sourceId,
          status: "Published",
          id: { not: versionId },
        },
        include: { source: true },
      });
      if (old)
        await this.decide(tx, user, old, ["Published"], {
          status: previous,
          action: previous,
          data: { effectiveTo: from },
        });
      await this.decide(tx, user, version, ["Approved"], {
        status: "Published",
        action: "Published",
        data: {
          effectiveFrom: from,
          publishedAt: new Date(),
          searchPending: !!this.embedder.model,
        },
      });
      await tx.legalSource.update({
        where: { id: version.sourceId },
        data: { lastReviewedAt: new Date(todayInSriLanka()) },
      });
      await applyPublication(tx, versionId, old?.id ?? null);
      // The assistant moves to the new wording in the same step.
      if (old) await retirePassages(tx, old.id);
      await indexVersion(tx, versionId);
    });
    // After the transaction, so the job cannot run before the passages exist.
    await this.indexing.add(versionId);
  }

  async archive(user: CurrentUser, versionId: string, reason: string) {
    await this.db.$transaction(async (tx) => {
      const version = await findVersion(tx, versionId);
      notOwn(user, version);
      await this.decide(tx, user, version, ["Published"], {
        status: "Archived",
        action: "Archived",
        note: `Archived: ${reason}`,
        data: { comment: reason },
      });
      await applyArchive(tx, versionId);
      await retirePassages(tx, versionId);
    });
  }

  private async queued(user: CurrentUser, rows: Version[]) {
    const sources = await Promise.all(
      rows.map((r) => sourceView(this.db, r.source, r.id)),
    );
    const versions = await versionViews(this.db, rows);
    return rows.map((row, i) => ({
      source: sources[i],
      version: versions[i],
      own: row.submittedBy === user.userId,
    }));
  }

  // Changes the state, then writes the history and audit entries.
  private async decide(
    tx: Prisma.TransactionClient,
    user: CurrentUser,
    version: Version,
    from: VersionStatus[],
    change: {
      status: VersionStatus;
      action: string;
      note?: string;
      data?: Prisma.SourceVersionUpdateManyMutationInput;
    },
  ) {
    await changeVersion(tx, version.id, from, {
      ...change.data,
      status: change.status,
    });
    await addHistory(tx, version.id, change.note ?? change.action);
    await this.audit.record(tx, {
      actorId: user.userId,
      role: "ADMIN",
      action: change.action,
      entityType: "source_version",
      entityId: version.id,
      label: `${version.source.title}, version ${version.versionNo}`,
      before: { status: statusText(version.status) },
      after: { status: statusText(change.status) },
    });
  }

  private async decision(
    tx: Prisma.TransactionClient,
    user: CurrentUser,
    version: Version,
    decision: "approved" | "returned",
    comment: string,
  ) {
    await tx.reviewDecision.create({
      data: {
        createdBy: user.userId,
        isDemo: true,
        targetType: "source_version",
        targetId: version.id,
        // Only a submitted version reaches a decision, so this is set.
        submitterId: version.submittedBy!,
        reviewerId: user.userId,
        decision,
        comment,
      },
    });
  }
}
