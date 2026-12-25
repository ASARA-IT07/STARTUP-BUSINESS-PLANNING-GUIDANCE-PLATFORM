import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service.js";
import type { SourceVersion } from "../../generated/prisma/client.js";
import {
  provisionView,
  provisionViews,
  sourceView,
  sourceViews,
  versionViews,
} from "../sources/source.views.js";

// Only content that has been published can ever leave this service.
@Injectable()
export class KnowledgeService {
  constructor(private readonly db: PrismaService) {}

  async list() {
    const rows = await this.current();
    const sources = await sourceViews(
      this.db,
      rows.map((r) => r.source),
      rows.map((r) => r.id),
    );
    const versions = await this.publicVersions(rows);
    return sources.map((source, i) => ({ source, version: versions[i] }));
  }

  // Without a versionId, the newest version that has been published.
  async get(sourceId: string, versionId?: string) {
    const source = await this.db.legalSource.findUnique({
      where: { id: sourceId },
    });
    const published = await this.db.sourceVersion.findMany({
      where: { sourceId, publishedAt: { not: null } },
      orderBy: { versionNo: "desc" },
    });
    const at = versionId ? published.findIndex((v) => v.id === versionId) : 0;
    const chosen = published[at];
    if (!source || !chosen) throw new NotFoundException();
    const versions = await this.publicVersions(published);
    return {
      source: await sourceView(this.db, source, chosen.id),
      version: versions[at],
      versions,
      provisions: await provisionViews(this.db, [chosen.id]),
      state:
        chosen.status === "Published"
          ? "Current"
          : chosen.status === "Archived"
            ? "Archived"
            : "Amended",
    };
  }

  async getProvision(sourceId: string, provisionId: string) {
    const provision = await this.db.provision.findFirst({
      where: {
        id: provisionId,
        version: { sourceId, publishedAt: { not: null } },
      },
    });
    if (!provision) throw new NotFoundException();
    const detail = await this.get(sourceId, provision.versionId);
    return { ...detail, provision: provisionView(provision) };
  }

  // Current versions only. Matches the same way as the frontend's demo search.
  async search(query: string) {
    const needle = query.trim().toLocaleLowerCase();
    if (!needle) return [];
    const has = (...texts: string[]) =>
      texts.join(" ").toLocaleLowerCase().includes(needle);
    const rows = await this.current();
    const sources = await sourceViews(
      this.db,
      rows.map((r) => r.source),
      rows.map((r) => r.id),
    );
    const provisions = await provisionViews(
      this.db,
      rows.map((r) => r.id),
    );
    return rows.flatMap((row, i) => {
      const source = sources[i];
      const found = provisions
        .filter((p) => p.versionId === row.id && has(p.heading, p.text))
        .map((provision) => ({ source, provision }));
      return has(source.title, source.officialRef)
        ? [{ source, provision: null }, ...found]
        : found;
    });
  }

  private current() {
    return this.db.sourceVersion.findMany({
      where: { status: "Published" },
      include: { source: true },
      orderBy: { source: { title: "asc" } },
    });
  }

  // Who wrote and reviewed it, and what was said, stays internal.
  private async publicVersions(rows: SourceVersion[]) {
    const versions = await versionViews(this.db, rows);
    return versions.map((v) => ({
      ...v,
      createdBy: "",
      submittedBy: null,
      reviewedBy: null,
      comment: null,
      history: [],
      searchPending: false,
    }));
  }
}
