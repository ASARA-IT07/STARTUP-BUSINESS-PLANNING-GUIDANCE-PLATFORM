"use client";

import { useEffect, useRef } from "react";

type SaveExitDialogProps = {
  resumeAt: string; // e.g. "Question 6" or "your review"
  onSave: () => void;
  onCancel: () => void;
};

export function SaveExitDialog({ resumeAt, onSave, onCancel }: SaveExitDialogProps) {
  const saveRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    saveRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1f2d25]/40 px-6" onClick={onCancel}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="save-exit-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] rounded-xl bg-white p-10 shadow-xl"
      >
        <h2 id="save-exit-title" className="text-2xl font-semibold text-gray-900">
          Save and exit?
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-[#3f4943]">
          Your answers so far are saved. Next time you log in, you&apos;ll pick up at {resumeAt}.
        </p>
        <div className="mt-6 flex gap-3">
          <button
            ref={saveRef}
            type="button"
            onClick={onSave}
            className="rounded-md bg-ob-brand px-5 py-2.5 text-[13px] font-semibold text-white hover:bg-ob-brand-394 focus:outline-none focus-visible:ring-2 focus-visible:ring-ob-brand focus-visible:ring-offset-2"
          >
            Save and exit
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border border-ob-accent-732 bg-white px-5 py-2.5 text-[13px] font-semibold text-ob-brand-406 hover:bg-ob-accent-972 focus:outline-none focus-visible:ring-2 focus-visible:ring-ob-brand"
          >
            Keep going
          </button>
        </div>
      </div>
    </div>
  );
}
