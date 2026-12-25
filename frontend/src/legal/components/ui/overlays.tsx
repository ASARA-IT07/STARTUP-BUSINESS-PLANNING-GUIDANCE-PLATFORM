"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { Button } from "@/legal/components/ui/Button";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

// The native <dialog> element traps focus, closes on Escape and restores focus itself.
function BaseDialog({
  open,
  onClose,
  title,
  children,
  className,
}: DialogProps & { className: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      className={`bg-card text-inherit shadow-xl backdrop:bg-black/40 ${className}`}
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id={titleId} className="text-lg font-bold text-heading">
          {title}
        </h2>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="p-1"
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function Modal(props: DialogProps) {
  return (
    <BaseDialog
      {...props}
      className="m-auto w-[min(32rem,92vw)] rounded-card p-6"
    />
  );
}

export function Drawer({
  side = "right",
  ...props
}: DialogProps & { side?: "left" | "right" }) {
  const position = side === "left" ? "mr-auto" : "ml-auto";
  return (
    <BaseDialog
      {...props}
      className={`my-0 h-dvh max-h-dvh w-[min(20rem,88vw)] overflow-y-auto p-4 ${position}`}
    />
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="mb-4 text-sm">{message}</p>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="danger"
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

export function Tooltip({
  text,
  children,
}: {
  text: string;
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <span
      className="group relative inline-flex"
      aria-describedby={id}
      tabIndex={0}
    >
      {children}
      <span
        id={id}
        role="tooltip"
        className="pointer-events-none invisible absolute bottom-full left-0 z-10 mb-1 w-48 rounded-lg bg-ink px-2 py-1 text-xs text-white group-focus-within:visible group-hover:visible"
      >
        {text}
      </span>
    </span>
  );
}

export function Popover({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <>
      <Button variant="secondary" popoverTarget={id}>
        {label}
      </Button>
      <div
        id={id}
        popover="auto"
        className="m-auto w-[min(22rem,92vw)] rounded-xl border border-line bg-card p-4 shadow-xl"
      >
        {children}
      </div>
    </>
  );
}
