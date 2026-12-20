"use client";

import { MoreHorizontal, type LucideIcon } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

export interface Action {
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
  // Red, and set apart from the others by a line.
  danger?: boolean;
}

// The "⋯" button of a list row. The button appears when the row (a parent with
// the "group" class) is hovered or focused, and always on touch screens.
export function ActionMenu({
  id,
  label,
  actions,
}: {
  id: string;
  label: string;
  actions: Action[];
}) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const items = () =>
    Array.from(
      root.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ??
        [],
    );

  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };

  const keys = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (event.key === "Tab") {
      setOpen(false);
      return;
    }
    const list = items();
    const at = list.indexOf(document.activeElement as HTMLButtonElement);
    const next = {
      ArrowDown: at + 1,
      ArrowUp: at - 1,
      Home: 0,
      End: list.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    list[(next + list.length) % list.length]?.focus();
  };

  return (
    <div ref={root} className="relative shrink-0">
      <button
        ref={trigger}
        id={id}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen(!open)}
        className={`flex size-9 items-center justify-center rounded-lg text-muted hover:bg-tint focus-visible:opacity-100 ${
          open
            ? "opacity-100"
            : "opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
        }`}
      >
        <MoreHorizontal size={18} aria-hidden="true" />
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={label}
          onKeyDown={keys}
          className="absolute top-full right-0 z-20 mt-1 w-44 rounded-xl border border-edge bg-white p-1 shadow-card-hover"
        >
          {actions.map(({ label, icon: Icon, onSelect, danger }) => (
            <div key={label} role="none">
              {danger && <hr role="separator" className="my-1 border-row" />}
              <button
                type="button"
                role="menuitem"
                tabIndex={-1}
                onClick={() => {
                  // Focus returns to "⋯" first, so a dialog can give it back.
                  close();
                  onSelect();
                }}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-tint focus:bg-tint ${
                  danger ? "text-danger" : "text-title"
                }`}
              >
                <Icon size={16} aria-hidden="true" />
                {label}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
