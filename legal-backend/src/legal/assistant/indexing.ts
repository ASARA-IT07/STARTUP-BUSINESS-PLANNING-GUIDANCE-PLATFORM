import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

// The assistant stops using a version's passages.
export async function retirePassages(tx: Tx, versionId: string) {
  await tx.knowledgeChunk.updateMany({
    where: { versionId },
    data: { isCurrent: false },
  });
}

// One passage for each provision that has text. Safe to run twice.
export async function indexVersion(tx: Tx, versionId: string) {
  if (await tx.knowledgeChunk.count({ where: { versionId } })) return;
  const provisions = await tx.provision.findMany({
    where: { versionId, text: { not: "" } },
    orderBy: { order: "asc" },
  });
  await tx.knowledgeChunk.createMany({
    data: provisions.map((p) => ({
      versionId,
      provisionId: p.id,
      text: `${p.heading}\n${p.text}`,
    })),
  });
}

// Catches up on versions published before indexing existed, such as seeded ones.
@Injectable()
export class Indexer implements OnApplicationBootstrap {
  private readonly log = new Logger("Indexing");

  constructor(private readonly db: PrismaService) {}

  async onApplicationBootstrap() {
    try {
      const versions = await this.db.sourceVersion.findMany({
        where: {
          status: "Published",
          provisions: { some: { text: { not: "" }, chunks: { none: {} } } },
        },
        select: { id: true },
      });
      for (const { id } of versions)
        await this.db.$transaction((tx) => indexVersion(tx, id));
    } catch (error) {
      // The server still starts; the health check reports the database.
      this.log.error("Could not index published versions", error);
    }
  }
}
