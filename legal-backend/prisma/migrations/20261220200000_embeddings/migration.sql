-- Search by meaning. Vectors from different models cannot be compared, so each
-- passage records which model made its own. The corpus is small, so there is no
-- approximate index: every current passage is compared.
CREATE EXTENSION IF NOT EXISTS vector;
ALTER TABLE "KnowledgeChunk" ADD COLUMN "embedding" vector(768);
ALTER TABLE "KnowledgeChunk" ADD COLUMN "embeddingModel" TEXT;

-- True from publishing until the assistant can search the version by meaning.
ALTER TABLE "SourceVersion" ADD COLUMN "searchPending" BOOLEAN NOT NULL DEFAULT false;
