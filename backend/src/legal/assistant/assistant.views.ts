import type {
  AnswerFeedback,
  Conversation,
  Prisma,
} from "../../generated/prisma/client.js";
import { isoDate } from "../common/dates.js";

// The shapes in the frontend's types/assistant.ts.
export const messageParts = {
  citations: { orderBy: { label: "asc" } },
} satisfies Prisma.MessageInclude;
type MessageRow = Prisma.MessageGetPayload<{ include: typeof messageParts }>;

export const citationViews = async (
  db: Prisma.TransactionClient,
  citations: MessageRow["citations"],
) => {
  const versions = await db.sourceVersion.findMany({
    where: { id: { in: citations.map((c) => c.versionId) } },
    select: { id: true, sourceId: true },
  });
  return citations.map((c) => ({
    sourceId: versions.find((v) => v.id === c.versionId)!.sourceId,
    versionId: c.versionId,
    provisionId: c.provisionId,
    label: c.label,
    versionDate: isoDate(c.versionDate),
  }));
};

export async function messageView(
  db: Prisma.TransactionClient,
  { citations, ...row }: MessageRow,
) {
  return {
    ...row,
    // Which model wrote it stays on the server.
    modelUsed: undefined,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    citations: await citationViews(db, citations),
  };
}

export const conversationView = (row: Conversation) => ({
  ...row,
  userId: undefined,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
  archivedAt: row.archivedAt && isoDate(row.archivedAt),
  lastMessageAt: row.lastMessageAt.toISOString(),
});

export const feedbackView = (row: AnswerFeedback) => ({
  ...row,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});
