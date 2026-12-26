"use client";

import Link from "next/link";
import { Button } from "@/legal/components/ui/Button";
import { FeedbackBar } from "@/legal/features/assistant/Feedback";
import { citationPath } from "@/legal/features/knowledge/reading";
import type { Message } from "@/legal/types/assistant";

export function Citations({ message }: { message: Message }) {
  // Greetings and Not available have no sources, so no empty list is drawn.
  if (message.citations.length === 0) return null;
  return (
    <ul className="space-y-1 text-xs">
      {message.citations.map((c) => (
        <li key={c.provisionId}>
          <Link
            href={citationPath(c)}
            className="font-semibold text-brand-text underline"
          >
            {c.label}
          </Link>
          <span className="text-muted"> · version of {c.versionDate}</span>
        </li>
      ))}
    </ul>
  );
}

function Answer({
  message,
  live,
  busy,
  onRetry,
}: {
  message: Message;
  live: string;
  busy: boolean;
  onRetry: (messageId: string) => void;
}) {
  if (message.status === "streaming") {
    return (
      <p className="text-sm break-words whitespace-pre-line">
        {live || "Looking in published sources…"}
      </p>
    );
  }
  if (message.status === "failed") {
    return (
      <div role="alert" className="space-y-2 text-sm text-danger">
        <p className="font-semibold">{message.content}</p>
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => onRetry(message.id)}
        >
          Retry
        </Button>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      {message.status === "not_available" ? (
        <div className="rounded-xl border-2 border-dashed border-amber-600 bg-amber-50 p-3 text-sm">
          <p className="font-bold text-amber-700">Not available</p>
          <p>{message.content.replace("Not available. ", "")}</p>
        </div>
      ) : (
        message.content && (
          <p className="text-sm break-words whitespace-pre-line">
            {message.content}
          </p>
        )
      )}
      {message.facts && message.facts.length > 0 && (
        <div className="rounded-xl border border-line bg-field p-3 text-sm">
          <p className="font-bold text-heading">From your records</p>
          <ul className="list-disc pl-5">
            {message.facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        </div>
      )}
      <Citations message={message} />
      <FeedbackBar messageId={message.id} />
    </div>
  );
}

export function MessageList({
  messages,
  live,
  busy,
  onRetry,
}: {
  messages: Message[];
  live: string;
  busy: boolean;
  onRetry: (messageId: string) => void;
}) {
  return (
    <ol aria-live="polite" className="space-y-3">
      {messages.map((message) => (
        <li
          key={message.id}
          className={
            message.role === "user"
              ? "ml-6 rounded-card bg-tint px-5 py-4"
              : "card-surface mr-2 p-6"
          }
        >
          <p className="mb-1 text-xs font-bold text-muted">
            {message.role === "user" ? "You" : "Assistant"}
          </p>
          {message.role === "user" ? (
            <p className="text-sm break-words whitespace-pre-line">
              {message.content}
            </p>
          ) : (
            <Answer
              message={message}
              live={live}
              busy={busy}
              onRetry={onRetry}
            />
          )}
        </li>
      ))}
    </ol>
  );
}
