import type { AssistantService } from "@/legal/services/assistant.service";
import { id, request, send } from "@/legal/services/http/client";
import { readEvents } from "@/legal/services/http/stream";

const role = "OWNER";
const base = (businessId: string) => `/businesses/${id(businessId)}`;

async function answer(
  response: Response,
  onStart: (conversationId: string) => void,
  onText: (text: string) => void,
) {
  let conversationId = "";
  let finished = false;
  await readEvents(response, (event, data) => {
    const body = data as { conversationId?: string; text?: string };
    if (event === "start") {
      conversationId = body.conversationId ?? "";
      onStart(conversationId);
    }
    if (event === "text") onText(body.text ?? "");
    if (event === "done") finished = true;
  });
  if (!finished)
    throw new Error("The answer was cut off. Open the conversation again.");
  return conversationId;
}

export const assistant: AssistantService = {
  listConversations: (businessId) =>
    request(`${base(businessId)}/conversations`, { role }),
  listMessages: (businessId, conversationId) =>
    request(
      `${base(businessId)}/conversations/${id(conversationId)}/messages`,
      { role },
    ),
  async ask(businessId, question, events) {
    const response = await send(`${base(businessId)}/questions`, {
      method: "POST",
      role,
      body: question,
    });
    return answer(response, events.onStart, events.onText);
  },
  async retry(businessId, messageId, onText) {
    const response = await send(
      `${base(businessId)}/messages/${id(messageId)}/retry`,
      { method: "POST", role },
    );
    await answer(response, () => {}, onText);
  },
  renameConversation: (businessId, conversationId, title) =>
    request(`${base(businessId)}/conversations/${id(conversationId)}/title`, {
      method: "PUT",
      role,
      body: { title },
    }),
  setArchived: (businessId, conversationId, archived) =>
    request(
      `${base(businessId)}/conversations/${id(conversationId)}/archived`,
      { method: "PUT", role, body: { archived } },
    ),
  pinConversation: (businessId, conversationId) =>
    request(`${base(businessId)}/conversations/${id(conversationId)}/pin`, {
      method: "PATCH",
      role,
    }),
  unpinConversation: (businessId, conversationId) =>
    request(`${base(businessId)}/conversations/${id(conversationId)}/pin`, {
      method: "DELETE",
      role,
    }),
  deleteConversation: (businessId, conversationId) =>
    request(`${base(businessId)}/conversations/${id(conversationId)}`, {
      method: "DELETE",
      role,
    }),
  listFeedback: (businessId) =>
    request(`${base(businessId)}/feedback`, { role }),
  saveFeedback: (businessId, messageId, feedback) =>
    request(`${base(businessId)}/messages/${id(messageId)}/feedback`, {
      method: "PUT",
      role,
      body: feedback,
    }),
};
