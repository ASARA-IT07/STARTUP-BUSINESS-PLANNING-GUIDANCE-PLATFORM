"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { SearchInput, TextField, Toggle } from "@/components/ui/fields";
import { ConfirmDialog, Modal } from "@/components/ui/overlays";
import { QueryState } from "@/components/ui/QueryState";
import { useToast } from "@/components/ui/Toast";
import {
  useAssistantChange,
  useConversations,
  type AssistantChange,
} from "@/features/assistant/queries";
import type { Conversation } from "@/types/assistant";

const SMALL = "text-xs font-semibold text-brand-text underline";

export function History({ activeId }: { activeId: string | null }) {
  const conversations = useConversations();
  const change = useAssistantChange();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [archived, setArchived] = useState(false);
  const [renaming, setRenaming] = useState<Conversation | null>(null);
  const [title, setTitle] = useState("");
  const [archiving, setArchiving] = useState<Conversation | null>(null);
  const run = (next: AssistantChange, done: string) =>
    change.mutate(next, {
      onSuccess: () => {
        toast(done);
        setRenaming(null);
      },
      onError: (error) => toast(error.message),
    });

  return (
    <div className="space-y-3">
      {/* A full page load, so an empty conversation always starts clean. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a
        href="/legal/assistant"
        className="flex min-h-10 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover"
      >
        New conversation
      </a>
      <SearchInput
        label="Search conversations"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <Toggle label="Show archived" checked={archived} onChange={setArchived} />
      <QueryState query={conversations}>
        {(rows) => {
          const needle = query.trim().toLocaleLowerCase();
          const shown = rows
            .filter(
              (c) =>
                Boolean(c.archivedAt) === archived &&
                c.title.toLocaleLowerCase().includes(needle),
            )
            .reverse()
            .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
          return shown.length === 0 ? (
            <p className="text-sm text-muted">
              {needle ? "Nothing matches." : "No conversations."}
            </p>
          ) : (
            <ul className="space-y-2">
              {shown.map((c) => (
                <li
                  key={c.id}
                  className={`rounded-xl border p-2 ${c.id === activeId ? "border-brand bg-tint" : "border-line-soft"}`}
                >
                  <Link
                    href={`/legal/assistant/${c.id}`}
                    aria-current={c.id === activeId ? "page" : undefined}
                    className="block text-sm font-semibold break-words text-heading"
                  >
                    {c.title}
                  </Link>
                  <span className="flex gap-3">
                    <button
                      type="button"
                      className={SMALL}
                      aria-label={`Rename ${c.title}`}
                      onClick={() => {
                        setTitle(c.title);
                        setRenaming(c);
                      }}
                    >
                      Rename
                    </button>
                    <button
                      type="button"
                      className={SMALL}
                      aria-label={`${archived ? "Unarchive" : "Archive"} ${c.title}`}
                      onClick={() =>
                        archived
                          ? run(
                              { type: "archive", id: c.id, archived: false },
                              "Unarchived",
                            )
                          : setArchiving(c)
                      }
                    >
                      {archived ? "Unarchive" : "Archive"}
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          );
        }}
      </QueryState>
      <Modal
        open={renaming !== null}
        onClose={() => setRenaming(null)}
        title="Rename conversation"
      >
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (renaming)
              run({ type: "rename", id: renaming.id, title }, "Renamed");
          }}
        >
          <TextField
            label="Title"
            value={title}
            maxLength={80}
            onChange={(event) => setTitle(event.target.value)}
          />
          <Button type="submit" disabled={!title.trim() || change.isPending}>
            Save title
          </Button>
        </form>
      </Modal>
      {archiving && (
        <ConfirmDialog
          open
          onClose={() => setArchiving(null)}
          title="Archive this conversation?"
          message="It moves to the archived list. You can bring it back."
          confirmLabel="Archive"
          onConfirm={() =>
            run(
              { type: "archive", id: archiving.id, archived: true },
              "Archived",
            )
          }
        />
      )}
    </div>
  );
}
