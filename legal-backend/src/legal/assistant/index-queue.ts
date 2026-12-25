import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from "@nestjs/common";
import { Queue, Worker } from "bullmq";
import { ENV } from "../../config/config.module.js";
import type { Env } from "../../config/env.js";
import { PrismaService } from "../../database/prisma.service.js";
import { Embedder } from "./embedder.js";

const NAME = "embed";

function connection(url: string) {
  const { hostname, port, username, password, protocol, pathname } = new URL(
    url,
  );
  return {
    host: hostname,
    port: Number(port || 6379),
    username: username || undefined,
    password: password || undefined,
    db: Number(pathname.slice(1) || 0),
    tls: protocol === "rediss:" ? {} : undefined,
    maxRetriesPerRequest: null,
  };
}

// The background job (W6) that adds meanings to a version's passages. With no
// embedding model there is nothing to do, and no job is made.
@Injectable()
export class IndexQueue implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger("Indexing");
  private queue?: Queue;
  private worker?: Worker;

  constructor(
    private readonly db: PrismaService,
    private readonly embedder: Embedder,
    @Inject(ENV) private readonly env: Env,
  ) {}

  onModuleInit() {
    if (!this.embedder.model) return;
    const options = {
      connection: connection(this.env.REDIS_URL),
      // Named after the database, so tests never take your own jobs.
      prefix: `legal:index:${new URL(this.env.DATABASE_URL).pathname.slice(1)}`,
    };
    this.queue = new Queue(NAME, options);
    this.worker = new Worker<{ versionId: string }>(
      NAME,
      (job) => this.embedVersion(job.data.versionId),
      options,
    );
    // Without these, a stopped container would crash the server.
    this.queue.on("error", () => {});
    this.worker.on("error", () => {});
    // The reason only: a provider's error object can hold what was sent.
    this.worker.on("failed", (job, error) =>
      this.log.error(`Version ${job?.data.versionId}: ${error.message}`),
    );
  }

  // Never fails the caller: a version left waiting is queued again at start.
  async add(versionId: string) {
    if (!this.queue) return;
    let timer: NodeJS.Timeout | undefined;
    const tooSlow = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("Redis did not answer")), 3000);
    });
    try {
      await Promise.race([
        this.queue.add(
          NAME,
          { versionId },
          {
            jobId: versionId,
            attempts: 3,
            backoff: { type: "exponential", delay: 5000 },
            removeOnComplete: true,
            removeOnFail: true,
          },
        ),
        tooSlow,
      ]);
    } catch (error) {
      this.log.error(`Could not queue version ${versionId}`, error);
    } finally {
      clearTimeout(timer);
    }
  }

  async embedVersion(versionId: string) {
    const { model } = this.embedder;
    if (!model) return;
    const chunks = await this.db.knowledgeChunk.findMany({
      where: {
        versionId,
        isCurrent: true,
        OR: [{ embeddingModel: null }, { embeddingModel: { not: model } }],
      },
    });
    if (chunks.length) {
      const vectors = await this.embedder.embed(
        chunks.map((c) => c.text),
        "passage",
      );
      for (const [i, { id }] of chunks.entries())
        await this.db.$executeRaw`
          UPDATE "KnowledgeChunk"
          SET "embedding" = ${JSON.stringify(vectors[i])}::vector,
              "embeddingModel" = ${model}
          WHERE "id" = ${id}::uuid`;
    }
    await this.db.sourceVersion.updateMany({
      where: { id: versionId },
      data: { searchPending: false },
    });
  }

  async onModuleDestroy() {
    await this.worker?.close();
    await this.queue?.close();
  }
}
