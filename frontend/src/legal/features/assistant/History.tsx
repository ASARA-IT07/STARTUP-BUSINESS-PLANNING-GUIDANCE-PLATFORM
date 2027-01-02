"use client";

import {
  Archive,
  ArchiveRestore,
  Pencil,
  Pin,
  PinOff,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ActionMenu } from "@/legal/components/ui/ActionMenu";
import { SearchInput } from "@/legal/components/ui/fields";
import { ConfirmDialog } from "@/legal/components/ui/overlays";
import { QueryState } from "@/legal/components/ui/QueryState";
import { useToast } from "@/legal/components/ui/Toast";
import {
  useAssistantChange,
  useConversations,
  type AssistantChange,
} from "@/legal/features/assistant/queries";
import type { Conversation } from "@/legal/types/assistant";

const menuId = (conversationId: string) => `menu-${conversationId}`;
// The row is drawn again after a change, so the focus is put back a moment later.
const refocus = (conversationId: string) =>
  setTimeout(
    () => document.getElementById(menuId(conversationId))?.focus(),
    50,
  );

export function History({ activeId }: { activeId: string | null }) {
  const conversations = useConversations();
  const change = useAssistantChange();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [archived, setArchived] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [problem, setProblem] = useState("");
  const [archiving, setArchiving] = useState<Conversation | null>(null);
  const [deleting, setDeleting] = useState<Conversation | null>(null);

  const run = (next: AssistantChange, done: string, after?: () => void) =>
    change.mutate(next, {
      onSuccess: () => {
        toast(done);
        after?.();
      },
      onError: (error) => toast(error.message),
    });

  const stopRenaming = (id: string) => {
    setRenaming(null);
    setProblem("");
    refocus(id);
  };
  const saveTitle = (c: Conversation) => {
    const next = title.trim();
    if (!next || next.length > 80) {
      setProblem("Use a title of 1 to 80 characters.");
      return;
    }
    if (next === c.title) stopRenaming(c.id);
    else
      run({ type: "rename", id: c.id, title: next }, "Renamed", () =>
        stopRenaming(c.id),
      );
  };

  const actions = (c: Conversation) => [
    {
      label: c.pinned ? "Unpin" : "Pin",
      icon: c.pinned ? PinOff : Pin,
      onSelect: () =>
        run(
          { type: "pin", id: c.id, pinned: !c.pinned },
          c.pinned ? "Unpinned" : "Pinned",
          () => refocus(c.id),
        ),
    },
    {
      label: "Rename",
      icon: Pencil,
      onSelect: () => {
        setTitle(c.title);
        setProblem("");
        setRenaming(c.id);
      },
    },
    {
      label: c.archivedAt ? "Unarchive" : "Archive",
      icon: c.archivedAt ? ArchiveRestore : Archive,
      onSelect: () =>
        c.archivedAt
          ? run({ type: "archive", id: c.id, archived: false }, "Unarchived")
          : setArchiving(c),
    },
    {
      label: "Delete",
      icon: Trash2,
      danger: true,
      onSelect: () => setDeleting(c),
    },
  ];

  const row = (c: Conversation) => (
    <li
      key={c.id}
      className={`group flex items-center gap-1 rounded-xl border py-1 pr-1 pl-3 ${
        c.id === activeId
          ? "border-brand bg-tint"
          : "border-transparent hover:bg-tint"
      }`}
    >
      {renaming === c.id ? (
        <form
          className="min-w-0 flex-1 py-1 pr-2"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            saveTitle(c);
          }}
        >
          <input
            aria-label="Conversation title"
            aria-invalid={problem ? true : undefined}
            aria-describedby={problem ? "rename-problem" : undefined}
            autoFocus
            value={title}
            onFocus={(event) => event.target.select()}
            onChange={(event) => {
              setTitle(event.target.value);
              setProblem("");
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                stopRenaming(c.id);
              }
            }}
            className="w-full rounded-lg border border-line bg-card px-2 py-1 text-sm"
          />
          {problem ? (
            <p id="rename-problem" role="alert" className="text-xs text-danger">
              {problem}
            </p>
          ) : (
            <p className="text-xs text-muted">Enter saves, Esc cancels.</p>
          )}
        </form>
      ) : (
        <>
          <Link
            href={`/legal/assistant/${c.id}`}
            aria-current={c.id === activeId ? "page" : undefined}
            className="min-w-0 flex-1 py-1.5 text-sm font-semibold break-words text-title"
          >
            {c.title}
          </Link>
          <ActionMenu
            id={menuId(c.id)}
            label={`Options for ${c.title}`}
            actions={actions(c)}
          />
        </>
      )}
    </li>
  );

  return (
    <div className="card-surface space-y-3 p-4">
      {/* A full page load, so an empty conversation always starts clean. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a
        href="/legal/assistant"
        className="flex min-h-10 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover"
      >
        New conversation
      </a>
      {/* There is nothing to search until there is a conversation. */}
      {(conversations.data?.length ?? 0) > 0 && (
        <SearchInput
          label="Search conversations"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      )}
      <div role="group" aria-label="Show" className="flex gap-1">
        {[false, true].map((value) => (
          <button
            key={String(value)}
            type="button"
            aria-pressed={archived === value}
            onClick={() => setArchived(value)}
            className={`flex-1 rounded-full px-3 py-1.5 text-sm font-semibold ${
              archived === value
                ? "bg-tint text-brand-text"
                : "text-muted hover:bg-tint"
            }`}
          >
            {value ? "Archived" : "Chats"}
          </button>
        ))}
      </div>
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
          if (shown.length === 0)
            return (
              <p className="text-sm text-muted">
                {needle ? "Nothing matches." : "No conversations."}
              </p>
            );
          const pinned = shown.filter((c) => c.pinned);
          const others = shown.filter((c) => !c.pinned);
          return (
            <div className="space-y-3">
              {pinned.length > 0 && (
                <section aria-label="Pinned conversations">
                  <h2 className="mb-1 flex items-center gap-1 px-3 text-xs font-bold tracking-wide text-muted uppercase">
                    <Pin size={12} aria-hidden="true" />
                    Pinned
                  </h2>
                  <ul className="space-y-1">{pinned.map(row)}</ul>
                </section>
              )}
              {others.length > 0 && (
                <ul
                  className={`space-y-1 ${pinned.length ? "border-t border-row pt-2" : ""}`}
                >
                  {others.map(row)}
                </ul>
              )}
            </div>
          );
        }}
      </QueryState>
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
      {deleting && (
        <ConfirmDialog
          open
          onClose={() => setDeleting(null)}
          title="Delete this conversation?"
          message="This can't be undone."
          confirmLabel="Delete"
          onConfirm={() =>
            run(
              { type: "delete", id: deleting.id },
              "Conversation deleted",
              () => {
                // The open conversation is gone, so start from a clean page.
                if (deleting.id === activeId)
                  // A full page load on purpose, as for "New conversation".
                  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
                  window.location.assign("/legal/assistant");
              },
            )
          }
        />
      )}
    </div>
  );
}
