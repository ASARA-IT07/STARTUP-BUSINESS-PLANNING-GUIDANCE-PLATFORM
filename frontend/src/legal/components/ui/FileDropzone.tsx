"use client";

import { Upload } from "lucide-react";
import { useId, useState } from "react";

// Choose a file by click, keyboard or drag and drop. The caller checks it.
export function FileDropzone({
  label,
  accept,
  hint,
  fileName,
  error,
  onFile,
}: {
  label: string;
  accept: string;
  hint: string;
  fileName?: string;
  error?: string;
  onFile: (file: File) => void;
}) {
  const id = useId();
  const [over, setOver] = useState(false);
  return (
    <div className="space-y-1">
      <label
        htmlFor={id}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          const file = event.dataTransfer.files[0];
          if (file) onFile(file);
        }}
        className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed px-4 py-6 text-center focus-within:outline-2 focus-within:outline-brand ${over ? "border-brand bg-tint" : "border-line bg-surface"}`}
      >
        <Upload size={24} aria-hidden="true" className="text-brand" />
        <span className="text-sm font-semibold text-heading">{label}</span>
        <span className="break-all text-sm">
          {fileName ?? "Click to choose, or drag a file here"}
        </span>
        <span className="text-xs text-muted">{hint}</span>
        <input
          id={id}
          type="file"
          accept={accept}
          className="sr-only"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onFile(file);
            event.target.value = "";
          }}
        />
      </label>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
