import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service.js";
import type { CurrentUser } from "../auth/current-user.js";
import type { FeedbackInput } from "./assistant.schemas.js";
import {
  citationViews,
  feedbackView,
  messageParts,
} from "./assistant.views.js";

@Injectable()
export class FeedbackService {
  constructor(private readonly db: PrismaService) {}

  async list(user: CurrentUser, businessId: string) {
    const rows = await this.db.answerFeedback.findMany({
      where: { businessId, createdBy: user.userId },
      orderBy: { createdAt: "asc" },
    });
    return rows.map(feedbackView);
  }

  // One for each answer: a second send changes the first.
  async save(
    user: CurrentUser,
    businessId: string,
    messageId: string,
    input: FeedbackInput,
  ) {
    const answer = await this.db.message.findFirst({
      where: {
        id: messageId,
        businessId,
        role: "assistant",
        conversation: { userId: user.userId },
      },
    });
    if (!answer) throw new NotFoundException();
    // A new report is open again, even if an earlier one was resolved.
    const data = {
      ...input,
      ...(input.issueType ? { status: "open" as const } : {}),
    };
    const row = await this.db.answerFeedback.upsert({
      where: { messageId },
      update: data,
      create: {
        ...data,
        businessId,
        messageId,
        createdBy: user.userId,
        isDemo: true,
      },
    });
    return feedbackView(row);
  }

  // The Curator's queue. Nothing that identifies the business, and none of the
  // "From your records" facts.
  async reports() {
    const rows = await this.db.answerFeedback.findMany({
      where: { issueType: { not: null } },
      include: { message: { include: messageParts } },
      orderBy: { createdAt: "asc" },
    });
    return Promise.all(
      rows.map(async ({ message, ...row }) => {
        const asked = await this.db.message.findFirst({
          where: {
            conversationId: message.conversationId,
            role: "user",
            createdAt: { lt: message.createdAt },
          },
          orderBy: { createdAt: "desc" },
        });
        return {
          id: row.id,
          createdAt: row.createdAt.toISOString(),
          question: asked?.content ?? "",
          answer: message.content,
          citations: await citationViews(this.db, message.citations),
          issueType: row.issueType!,
          comment: row.comment,
          status: row.status,
        };
      }),
    );
  }

  async resolve(reportId: string) {
    const { count } = await this.db.answerFeedback.updateMany({
      where: { id: reportId, issueType: { not: null } },
      data: { status: "resolved" },
    });
    if (!count) throw new NotFoundException();
  }
}
