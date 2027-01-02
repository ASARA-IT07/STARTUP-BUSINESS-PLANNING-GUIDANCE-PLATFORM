"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { MOCK_DATA } from "@/legal/config/features";
import { DemoRibbon } from "@/legal/components/legal/DemoRibbon";
import { Button } from "@/legal/components/ui/Button";
import { Card } from "@/legal/components/ui/Card";
import { TextArea } from "@/legal/components/ui/fields";
import { PageHeader } from "@/legal/components/ui/layout";
import { QueryState } from "@/legal/components/ui/QueryState";
import { EmptyState } from "@/legal/components/ui/states";
import { useToast } from "@/legal/components/ui/Toast";
import { useBusiness } from "@/legal/context/BusinessContext";
import { History } from "@/legal/features/assistant/History";
import { Citations, MessageList } from "@/legal/features/assistant/MessageList";
import { useMessages } from "@/legal/features/assistant/queries";
import { useChecklist } from "@/legal/features/checklist/queries";
import { progress } from "@/legal/features/checklist/summary";
import { services } from "@/legal/services";
import { NotFoundError } from "@/legal/services/errors";
import { queryKeys } from "@/legal/services/query-keys";

// An unsent question is kept per business and conversation until the tab closes.
function readDraft(key: string) {
  try {
    return globalThis.sessionStorage?.getItem(key) ?? "";
  } catch {
    return "";
  }
}
function writeDraft(key: string, value: string) {
  try {
    if (value) globalThis.sessionStorage.setItem(key, value);
    else globalThis.sessionStorage.removeItem(key);
  } catch {
    // Storage can be blocked; the draft then lasts only while the page is open.
  }
}

export function Workspace({
  conversationId = null,
  requirementId = null,
}: {
  conversationId?: string | null;
  requirementId?: string | null;
}) {
  const { business } = useBusiness();
  const { businessId } = business;
  const draftKey = `legal.demo.draft.${businessId}.${conversationId ?? "new"}`;
  const [activeId, setActiveId] = useState(conversationId);
  const [draft, setDraft] = useState(() => readDraft(draftKey));
  const [live, setLive] = useState("");
  const [busy, setBusy] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const messages = useMessages(activeId);
  const checklist = useChecklist();
  const client = useQueryClient();
  const toast = useToast();
  const refresh = () =>
    client.invalidateQueries({ queryKey: queryKeys.business(businessId) });
  const type = (value: string) => {
    setDraft(value);
    writeDraft(draftKey, value);
  };
  const about = checklist.data?.find(
    (e) => e.requirement.id === requirementId,
  )?.requirement;
  const lastAnswer = messages.data?.findLast(
    (m) => m.role === "assistant" && m.citations.length > 0,
  );

  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setLive("");
    try {
      await work();
    } catch (error) {
      toast((error as Error).message);
    }
    // A load of the messages that began before the answer was saved must not be
    // reused: the refresh would keep its old result, without the sources.
    await client.cancelQueries({
      queryKey: queryKeys.business(businessId, "messages"),
    });
    await refresh();
    setBusy(false);
  };
  const ask = () => {
    const question = draft.trim();
    if (!question || busy) return;
    void run(() =>
      services.assistant.ask(
        businessId,
        {
          conversationId: activeId,
          question,
          requirementId,
          localHour: new Date().getHours(),
        },
        {
          onStart: (id) => {
            type("");
            setActiveId(id);
            // Changes the address without reloading, so the answer keeps arriving.
            window.history.replaceState(null, "", `/legal/assistant/${id}`);
            void refresh();
          },
          onText: setLive,
        },
      ),
    );
  };

  return (
    <>
      <PageHeader
        title="Legal assistant"
        description={`Answering for ${business.name}`}
        actions={<DemoRibbon />}
      />
      <p className="text-sm text-muted">
        {!MOCK_DATA
          ? "Answers come from published sources. Check the source before you act."
          : "This demo assistant matches words against published demo sources. It is not an AI model yet."}
      </p>
      <div className="lg:hidden">
        <Button
          variant="secondary"
          aria-expanded={showHistory}
          onClick={() => setShowHistory(!showHistory)}
        >
          Conversations
        </Button>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[240px_minmax(0,1fr)] 2xl:grid-cols-[260px_minmax(0,1fr)_280px]">
        <div className={showHistory ? "" : "hidden lg:block"}>
          <History activeId={activeId} />
        </div>
        <div className="min-w-0 space-y-3">
          {messages.error instanceof NotFoundError ? (
            <EmptyState
              title="Conversation not found"
              message="It does not belong to this business."
            />
          ) : (
            <>
              {activeId === null ? (
                <EmptyState
                  title="Ask a legal question"
                  message="Answers come only from published sources, with citations."
                />
              ) : (
                <QueryState query={messages}>
                  {(rows) => (
                    <MessageList
                      messages={rows}
                      live={live}
                      busy={busy}
                      onRetry={(id) =>
                        void run(() => {
                          const done = services.assistant.retry(
                            businessId,
                            id,
                            setLive,
                          );
                          void refresh();
                          return done;
                        })
                      }
                    />
                  )}
                </QueryState>
              )}
              {about && (
                <p className="text-sm">
                  Asking about: <strong>{about.title}</strong>
                </p>
              )}
              <form
                className="space-y-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  ask();
                }}
              >
                <TextArea
                  label="Your question"
                  value={draft}
                  maxLength={1000}
                  rows={3}
                  hint="Enter sends. Shift and Enter adds a line."
                  onChange={(event) => type(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      ask();
                    }
                  }}
                />
                <Button type="submit" disabled={busy || !draft.trim()}>
                  {busy ? "Answering…" : "Ask"}
                </Button>
              </form>
            </>
          )}
        </div>
        <div className="space-y-4 lg:col-start-2 2xl:col-start-auto">
          <Card title="Sources for the last answer">
            {lastAnswer ? (
              <Citations message={lastAnswer} />
            ) : (
              <p className="text-sm text-muted">No sources yet.</p>
            )}
          </Card>
          <Card title="Your business">
            <p className="text-sm font-semibold">{business.name}</p>
            <p className="text-xs text-muted">
              {[business.type, business.location, business.stage]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {checklist.data && (
              <p className="mt-2 text-sm">
                {progress(checklist.data).outstanding} requirements outstanding
              </p>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
