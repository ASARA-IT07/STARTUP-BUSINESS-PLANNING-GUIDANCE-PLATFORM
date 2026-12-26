import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Res,
} from "@nestjs/common";
import { ApiOperation, ApiProduces, ApiTags } from "@nestjs/swagger";
import type { Response } from "express";
import type { CurrentUser } from "../auth/current-user.js";
import { Roles, User } from "../auth/decorators.js";
import { IdPipe, ZodBody, ZodPipe } from "../common/input.js";
import {
  archivedSchema,
  feedbackSchema,
  questionSchema,
  titleSchema,
  type Archived,
  type FeedbackInput,
  type Question,
  type Title,
} from "./assistant.schemas.js";
import { AssistantService } from "./assistant.service.js";
import { FeedbackService } from "./feedback.service.js";

type Pending = Awaited<ReturnType<AssistantService["ask"]>>;

// The business ownership guard applies to every address here.
@ApiTags("assistant")
@Roles("OWNER")
@Controller("businesses/:businessId")
export class AssistantController {
  constructor(
    private readonly assistant: AssistantService,
    private readonly feedback: FeedbackService,
  ) {}

  @Get("conversations")
  @ApiOperation({ summary: "Your conversations for this business" })
  list(@User() user: CurrentUser, @Param("businessId") businessId: string) {
    return this.assistant.conversations(user, businessId);
  }

  @Get("conversations/:conversationId/messages")
  @ApiOperation({ summary: "One conversation's messages" })
  messages(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
    @Param("conversationId", IdPipe) conversationId: string,
  ) {
    return this.assistant.messages(user, businessId, conversationId);
  }

  @Post("questions")
  @ZodBody(questionSchema)
  @ApiProduces("text/event-stream")
  @ApiOperation({ summary: "Streams 'start', 'text' and 'done' events" })
  async ask(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
    @Body(new ZodPipe(questionSchema)) body: Question,
    @Res() response: Response,
  ) {
    // Refusals happen here, as ordinary errors, before the stream opens.
    const pending = await this.assistant.ask(user, businessId, body);
    await this.stream(response, user, pending);
  }

  @Post("messages/:messageId/retry")
  @ApiProduces("text/event-stream")
  @ApiOperation({ summary: "Tries a failed answer again" })
  async retry(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
    @Param("messageId", IdPipe) messageId: string,
    @Res() response: Response,
  ) {
    const pending = await this.assistant.retry(user, businessId, messageId);
    await this.stream(response, user, pending);
  }

  @Put("conversations/:conversationId/title")
  @ZodBody(titleSchema)
  @ApiOperation({ summary: "Renames a conversation" })
  rename(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
    @Param("conversationId", IdPipe) conversationId: string,
    @Body(new ZodPipe(titleSchema)) body: Title,
  ) {
    const { title } = body;
    return this.assistant.rename(user, businessId, conversationId, title);
  }

  @Put("conversations/:conversationId/archived")
  @ZodBody(archivedSchema)
  @ApiOperation({ summary: "Archives or restores; nothing is deleted" })
  setArchived(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
    @Param("conversationId", IdPipe) conversationId: string,
    @Body(new ZodPipe(archivedSchema)) body: Archived,
  ) {
    const { archived } = body;
    return this.assistant.setArchived(
      user,
      businessId,
      conversationId,
      archived,
    );
  }

  @Patch("conversations/:conversationId/pin")
  @ApiOperation({ summary: "Pins a conversation to the top" })
  pin(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
    @Param("conversationId", IdPipe) conversationId: string,
  ) {
    return this.assistant.setPinned(user, businessId, conversationId, true);
  }

  @Delete("conversations/:conversationId/pin")
  @ApiOperation({ summary: "Unpins a conversation" })
  unpin(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
    @Param("conversationId", IdPipe) conversationId: string,
  ) {
    return this.assistant.setPinned(user, businessId, conversationId, false);
  }

  @Delete("conversations/:conversationId")
  @HttpCode(204)
  @ApiOperation({ summary: "Deletes a conversation for good" })
  remove(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
    @Param("conversationId", IdPipe) conversationId: string,
  ) {
    return this.assistant.remove(user, businessId, conversationId);
  }

  @Get("feedback")
  @ApiOperation({ summary: "Your ratings and reports" })
  listFeedback(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
  ) {
    return this.feedback.list(user, businessId);
  }

  @Put("messages/:messageId/feedback")
  @ZodBody(feedbackSchema)
  @ApiOperation({ summary: "Rates an answer or reports a problem" })
  saveFeedback(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
    @Param("messageId", IdPipe) messageId: string,
    @Body(new ZodPipe(feedbackSchema)) body: FeedbackInput,
  ) {
    return this.feedback.save(user, businessId, messageId, body);
  }

  // Server-sent events. If the reader leaves, the answer is still saved.
  private async stream(
    response: Response,
    user: CurrentUser,
    pending: { reply: Pending["reply"]; question: string; localHour?: number },
  ) {
    response.status(200).set({
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache",
    });
    const send = (event: string, data: object) => {
      if (response.writable)
        response.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };
    send("start", { conversationId: pending.reply.conversationId });
    const message = await this.assistant.answer(user, pending, (text) =>
      send("text", { text }),
    );
    send("done", message);
    response.end();
  }
}
