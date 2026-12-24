"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { ArrowUpRight, MessageCircle, Send } from "lucide-react";
import { getMockAssistantResponse } from "@/services/mock/assistant-service";
import {
  getAssistantPositionSnapshot,
  parseAssistantPosition,
  saveAssistantPosition,
  subscribeToAssistantPosition,
  type AssistantPosition,
} from "@/services/mock/assistant-position-service";
import type { AssistantMessage } from "@/types/assistant";
import type { KnowledgeSourceCitation } from "@/types/knowledge-base";

const positionOptions: Array<{ value: AssistantPosition; label: string }> = [
  { value: "TOP_LEFT", label: "Top left" },
  { value: "TOP_RIGHT", label: "Top right" },
  { value: "BOTTOM_LEFT", label: "Bottom left" },
  { value: "BOTTOM_RIGHT", label: "Bottom right" },
];

export function AssistantWorkspace() {
  const positionSnapshot = useSyncExternalStore(
    subscribeToAssistantPosition,
    getAssistantPositionSnapshot,
    () => null,
  );
  const position = parseAssistantPosition(positionSnapshot);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [positionError, setPositionError] = useState("");

  async function submitQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = question.trim();
    if (!text) {
      setError("Enter a search term for published source metadata.");
      return;
    }

    try {
      setIsLoading(true);
      const response = await getMockAssistantResponse(text);
      const now = new Date().toISOString();
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "USER",
          text,
          citations: [],
          createdAt: now,
        },
        {
          id: crypto.randomUUID(),
          role: "ASSISTANT",
          text: response.text,
          citations: response.citations,
          createdAt: now,
        },
      ]);
      setQuestion("");
      setError("");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Published sources could not be read.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  function changePosition(value: string) {
    const nextPosition = positionOptions.find((option) => option.value === value);
    if (!nextPosition) {
      return;
    }
    try {
      saveAssistantPosition(nextPosition.value);
      setPositionError("");
    } catch (caught) {
      setPositionError(
        caught instanceof Error
          ? caught.message
          : "Assistant position could not be saved.",
      );
    }
  }

  return (
    <div className="assistant-workspace">
      <section className="content-card assistant-panel">
        <div className="assistant-panel-header">
          <div className="assistant-panel-icon">
            <MessageCircle aria-hidden="true" size={19} />
          </div>
          <div>
            <h3>ASARA Legal Assistant</h3>
            <p>Searches published source metadata only; not legal advice.</p>
          </div>
        </div>

        <div aria-live="polite" className="assistant-messages">
          {messages.length === 0 ? (
            <div className="assistant-welcome">
              <p>
                Ask about a published source. Responses are limited to
                recorded source metadata.
              </p>
            </div>
          ) : (
            messages.map((message) => (
              <AssistantMessageView key={message.id} message={message} />
            ))
          )}
        </div>

        {error && (
          <p className="form-error assistant-error" role="alert">
            {error}
          </p>
        )}
        <form className="assistant-question-form" onSubmit={submitQuestion}>
          <label className="visually-hidden" htmlFor="assistant-question">
            Enter a question
          </label>
          <textarea
            id="assistant-question"
            onChange={(event) => {
              setQuestion(event.target.value);
              setError("");
            }}
            placeholder="Search published source metadata"
            rows={2}
            value={question}
          />
          <button className="primary-button" disabled={isLoading} type="submit">
            <Send aria-hidden="true" size={15} />
            {isLoading ? "Searching…" : "Search"}
          </button>
        </form>
      </section>

      <section className="content-card assistant-preferences">
        <h3>Floating button</h3>
        <p>
          Choose where the assistant button appears. Your choice is saved
          automatically.
        </p>
        <label htmlFor="assistant-position">Button position</label>
        <select
          id="assistant-position"
          onChange={(event) => changePosition(event.target.value)}
          value={position}
        >
          {positionOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {positionError && (
          <span className="form-error" role="alert">
            {positionError}
          </span>
        )}
      </section>
    </div>
  );
}

function AssistantMessageView({ message }: { message: AssistantMessage }) {
  return (
    <article className={`assistant-message assistant-message-${message.role.toLowerCase()}`}>
      <p>{message.text}</p>
      {message.citations.length > 0 && (
        <CitationList citations={message.citations} />
      )}
    </article>
  );
}

function CitationList({
  citations,
}: {
  citations: KnowledgeSourceCitation[];
}) {
  return (
    <div className="assistant-citations">
      <h4>Published source records</h4>
      {citations.map((citation) => (
        <Link
          href={`/legal/knowledge-base?source=${encodeURIComponent(citation.sourceId)}`}
          key={citation.sourceId}
        >
          <span>
            <strong>{citation.title}</strong>
            <small>{citation.authority}</small>
          </span>
          <ArrowUpRight aria-hidden="true" size={14} />
        </Link>
      ))}
    </div>
  );
}
