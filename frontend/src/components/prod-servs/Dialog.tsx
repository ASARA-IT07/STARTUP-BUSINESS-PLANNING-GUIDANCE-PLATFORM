"use client";

// A small window on top of the page. Escape or a click outside closes it.
import { useEffect, useRef, type ReactNode } from "react";

type DialogProps = { title: string; onClose: () => void; children: ReactNode };

export default function Dialog({ title, onClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  // showModal also keeps the keyboard inside the window
  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose(); // the dark area around the window
      }}
      className="m-auto w-full max-w-[380px] rounded-xl bg-white text-gray-800 shadow-xl backdrop:bg-[#1f2d25]/40"
    >
      <div className="p-6">
        <h2 className="break-words text-[16px] font-bold text-[#1f4d36]">{title}</h2>
        {children}
      </div>
    </dialog>
  );
}
