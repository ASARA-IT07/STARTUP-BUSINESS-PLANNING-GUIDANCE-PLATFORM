import type { Prisma } from "../../generated/prisma/client.js";
import { searchTerms } from "./answer.js";

export interface Passage {
  chunkId: string;
  sourceId: string;
  versionId: string;
  provisionId: string;
  title: string;
  number: string;
  heading: string;
  text: string;
  effectiveFrom: Date;
}

const LIMIT = 3;

// Current passages of published versions that share words with the question,
// best first. The cited ones (of the requirement asked about) always count.
export async function retrieve(
  db: Prisma.TransactionClient,
  question: string,
  cited: string[] = [],
): Promise<Passage[]> {
  const terms = searchTerms(question).join(" | ");
  if (!terms && !cited.length) return [];
  return db.$queryRaw<Passage[]>`
    SELECT c."id" AS "chunkId", s."id" AS "sourceId", c."versionId",
           c."provisionId", s."title", p."number", p."heading", p."text",
           v."effectiveFrom"
    FROM "KnowledgeChunk" c
    JOIN "Provision" p ON p."id" = c."provisionId"
    JOIN "SourceVersion" v ON v."id" = c."versionId"
    JOIN "LegalSource" s ON s."id" = v."sourceId"
    CROSS JOIN to_tsquery('english', ${terms}) q
    WHERE c."isCurrent" AND v."status" = 'Published'
      AND (to_tsvector('english', c."text") @@ q
           OR c."provisionId" = ANY(${cited}::uuid[]))
    ORDER BY (c."provisionId" = ANY(${cited}::uuid[])) DESC,
             ts_rank(to_tsvector('english', c."text"), q) DESC,
             s."title", p."order"
    LIMIT ${LIMIT}`;
}
