"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  MessageCircle,
  Minimize2,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { getMockAssistantResponse } from "@/services/mock/assistant-service";
import type { AssistantMessage } from "@/types/assistant";
import type { KnowledgeSourceCitation } from "@/types/knowledge-base";
import type { AssistantPosition } from "@/services/mock/assistant-position-service";

export function AssistantChatPanel({
  isOpen,
  position,
  onMinimize,
  onClose,
}: {
  isOpen: boolean;
  position: AssistantPosition;
  onMinimize: () => void;
  onClose: () => void;
}) {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const requestId = useRef(0);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onMinimize();
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isOpen, onMinimize]);

  async function submitQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = question.trim();
    if (!text || isLoading) {
      return;
    }

    const activeRequest = ++requestId.current;
    const createdAt = new Date().toISOString();
    setMessages((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        role: "USER",
        text,
        citations: [],
        createdAt,
      },
    ]);
    setQuestion("");
    setError("");
    setIsLoading(true);

    try {
      const response = await getMockAssistantResponse(text);
      if (activeRequest !== requestId.current) {
        return;
      }
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "ASSISTANT",
          text: response.text,
          citations: response.citations,
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch (caught) {
      if (activeRequest === requestId.current) {
        setError(
          caught instanceof Error
            ? caught.message
            : "Published sources could not be read.",
        );
      }
    } finally {
      if (activeRequest === requestId.current) {
        setIsLoading(false);
      }
    }
  }

  function closePanel() {
    requestId.current += 1;
    setQuestion("");
    setMessages([]);
    setError("");
    setIsLoading(false);
    onClose();
  }

  return (
    <section
      aria-label="ASARA Legal assistant"
      className={`assistant-chat-panel assistant-chat-position-${position.toLowerCase().replace("_", "-")}`}
      hidden={!isOpen}
      id="assistant-widget-panel"
      role="dialog"
    >
      <header className="assistant-chat-header">
        <div className="assistant-chat-heading">
          <span className="assistant-panel-icon">
            <MessageCircle aria-hidden="true" size={18} />
          </span>
          <div>
            <h2>ASARA Legal assistant</h2>
            <p>Published source search</p>
          </div>
        </div>
        <div className="assistant-chat-controls">
          <button
            aria-label="Minimize assistant"
            onClick={onMinimize}
            title="Minimize"
            type="button"
          >
            <Minimize2 aria-hidden="true" size={16} />
          </button>
          <button
            aria-label="Close assistant and clear this conversation"
            onClick={closePanel}
            title="Close and clear conversation"
            type="button"
          >
            <X aria-hidden="true" size={17} />
          </button>
        </div>
      </header>

      <p className="assistant-chat-disclaimer">
        Searches published source metadata in this browser. Private documents
        are not searched; results are not legal advice.
      </p>

      <div aria-live="polite" className="assistant-chat-messages">
        {messages.length === 0 ? (
          <div className="assistant-welcome">
            <Sparkles aria-hidden="true" size={18} />
            <p>
              Ask about a published source. Responses are limited to recorded
              source metadata.
            </p>
          </div>
        ) : (
          messages.map((message) => (
            <article
              className={`assistant-message assistant-message-${message.role.toLowerCase()}`}
              key={message.id}
            >
              <p>{message.text}</p>
              {message.citations.length > 0 && (
                <CitationList citations={message.citations} />
              )}
            </article>
          ))
        )}
        {isLoading && (
          <p className="assistant-loading" role="status">
            Searching published metadata…
          </p>
        )}
      </div>

      {error && (
        <p className="form-error assistant-error" role="alert">
          {error}
        </p>
      )}
      <form className="assistant-question-form" onSubmit={submitQuestion}>
        <label className="visually-hidden" htmlFor="assistant-question">
          Search published source metadata
        </label>
        <textarea
          id="assistant-question"
          onChange={(event) => {
            setQuestion(event.target.value);
            setError("");
          }}
          placeholder="Search published sources…"
          rows={2}
          value={question}
        />
        <button
          className="primary-button"
          disabled={!question.trim() || isLoading}
          type="submit"
        >
          <Send aria-hidden="true" size={15} />
          Search
        </button>
      </form>
    </section>
  );
}

function CitationList({
  citations,
}: {
  citations: KnowledgeSourceCitation[];
}) {
  return (
    <div className="assistant-citations">
      <h3>Matching published records</h3>
      {citations.map((citation) => (
        <Link
          href={`/legal/knowledge-base?source=${encodeURIComponent(citation.sourceId)}`}
          key={citation.sourceId}
        >
          <span>
            <strong>{citation.title}</strong>
            <small>{citation.authority || "Authority not recorded"}</small>
            {citation.provision && <small>Reference: {citation.provision}</small>}
          </span>
          <ArrowUpRight aria-hidden="true" size={14} />
        </Link>
      ))}
    </div>
  );
}
