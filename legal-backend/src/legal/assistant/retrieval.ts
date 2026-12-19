import type { Prisma } from "../../generated/prisma/client.js";
import { searchTerms } from "./answer.js";
import type { Embedder } from "./embedder.js";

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
const CANDIDATES = 12;

type Db = Prisma.TransactionClient;

// A passage's text is the chunk without its first line, the heading. Only
// current passages of published versions can ever come back.
async function byWords(db: Db, question: string, cited: string[]) {
  const terms = searchTerms(question).join(" | ");
  if (!terms && !cited.length) return [];
  return db.$queryRaw<Passage[]>`
    SELECT c."id" AS "chunkId", s."id" AS "sourceId", c."versionId",
           c."provisionId", s."title", p."number", p."heading",
           substr(c."text", strpos(c."text", chr(10)) + 1) AS "text",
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
    LIMIT ${CANDIDATES}`;
}

async function byMeaning(db: Db, embedder: Embedder, question: string) {
  const { model, minSimilarity } = embedder;
  // Nothing to compare with: do not send the question anywhere for this.
  const ready = await db.knowledgeChunk.count({
    where: { isCurrent: true, embeddingModel: model },
  });
  if (!model || !ready) return [];
  const [vector] = await embedder.embed([question], "question");
  const asked = JSON.stringify(vector);
  return db.$queryRaw<Passage[]>`
    SELECT c."id" AS "chunkId", s."id" AS "sourceId", c."versionId",
           c."provisionId", s."title", p."number", p."heading",
           substr(c."text", strpos(c."text", chr(10)) + 1) AS "text",
           v."effectiveFrom"
    FROM "KnowledgeChunk" c
    JOIN "Provision" p ON p."id" = c."provisionId"
    JOIN "SourceVersion" v ON v."id" = c."versionId"
    JOIN "LegalSource" s ON s."id" = v."sourceId"
    WHERE c."isCurrent" AND v."status" = 'Published'
      AND c."embeddingModel" = ${model}
      AND 1 - (c."embedding" <=> ${asked}::vector) >= ${minSimilarity}::float8
    ORDER BY c."embedding" <=> ${asked}::vector
    LIMIT ${CANDIDATES}`;
}

// Passages close in meaning or sharing words, best first, one for each
// provision. The cited ones (of the requirement asked about) always count.
export async function retrieve(
  db: Db,
  embedder: Embedder,
  question: string,
  cited: string[] = [],
): Promise<Passage[]> {
  const words = await byWords(db, question, cited);
  let close: Passage[] = [];
  try {
    if (embedder.model) close = await byMeaning(db, embedder, question);
  } catch (error) {
    // Words alone may do. With nothing, "Not available" would mislead.
    if (!words.length) throw error;
  }

  // Ranked high in either list counts; in both counts more.
  const found = new Map<string, { passage: Passage; score: number }>();
  for (const list of [words, close]) {
    const seen = new Set<string>();
    list.forEach((passage, rank) => {
      const { provisionId } = passage;
      if (seen.has(provisionId)) return;
      seen.add(provisionId);
      const row = found.get(provisionId) ?? {
        passage,
        score: cited.includes(provisionId) ? 1 : 0,
      };
      row.score += 1 / (60 + rank);
      found.set(provisionId, row);
    });
  }
  return [...found.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, LIMIT)
    .map((row) => row.passage);
}
