import { Module } from "@nestjs/common";
import { ENV } from "../../config/config.module.js";
import { createEmbedder } from "./ai-models.js";
import { Embedder } from "./embedder.js";
import { IndexQueue } from "./index-queue.js";
import { Indexer } from "./indexing.js";

@Module({
  providers: [
    { provide: Embedder, useFactory: createEmbedder, inject: [ENV] },
    IndexQueue,
    Indexer,
  ],
  exports: [Embedder, IndexQueue],
})
export class IndexingModule {}
