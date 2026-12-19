import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from "@nestjs/common";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { PrismaService } from "../../database/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { Embedder } from "./embedder.js";
import { IndexQueue } from "./index-queue.js";

type Tx = Prisma.TransactionClient;

// The assistant stops using a version's passages.
export async function retirePassages(tx: Tx, versionId: string) {
  await tx.knowledgeChunk.updateMany({
    where: { versionId },
    data: { isCurrent: false },
  });
}

// A long provision becomes several passages; each still cites the provision.
const splitter = new RecursiveCharacterTextSplitter({
  chunkSize: 1500,
  chunkOverlap: 200,
});

// Passages for each provision that has text. Safe to run twice. Words can be
// searched at once; meanings are added by the background job.
export async function indexVersion(tx: Tx, versionId: string) {
  if (await tx.knowledgeChunk.count({ where: { versionId } })) return;
  const provisions = await tx.provision.findMany({
    where: { versionId, text: { not: "" } },
    orderBy: { order: "asc" },
  });
  const data = [];
  for (const p of provisions)
    for (const piece of await splitter.splitText(p.text))
      data.push({
        versionId,
        provisionId: p.id,
        text: `${p.heading}\n${piece}`,
      });
  await tx.knowledgeChunk.createMany({ data });
}

// Catches up when the server starts: versions published before indexing
// existed, and ones still waiting for their embeddings.
@Injectable()
export class Indexer implements OnApplicationBootstrap {
  private readonly log = new Logger("Indexing");

  constructor(
    private readonly db: PrismaService,
    private readonly embedder: Embedder,
    private readonly queue: IndexQueue,
  ) {}

  async onApplicationBootstrap() {
    try {
      const unindexed = await this.db.sourceVersion.findMany({
        where: {
          status: "Published",
          provisions: { some: { text: { not: "" }, chunks: { none: {} } } },
        },
        select: { id: true },
      });
      for (const { id } of unindexed)
        await this.db.$transaction((tx) => indexVersion(tx, id));

      const { model } = this.embedder;
      if (!model) {
        await this.db.sourceVersion.updateMany({
          where: { searchPending: true },
          data: { searchPending: false },
        });
        return;
      }
      const waiting = await this.db.sourceVersion.findMany({
        where: {
          status: "Published",
          provisions: {
            some: {
              chunks: {
                some: {
                  isCurrent: true,
                  OR: [
                    { embeddingModel: null },
                    { embeddingModel: { not: model } },
                  ],
                },
              },
            },
          },
        },
        select: { id: true },
      });
      for (const { id } of waiting) {
        await this.db.sourceVersion.update({
          where: { id },
          data: { searchPending: true },
        });
        await this.queue.add(id);
      }
    } catch (error) {
      // The server still starts; the health check reports the database.
      this.log.error("Could not index published versions", error);
    }
  }
}
