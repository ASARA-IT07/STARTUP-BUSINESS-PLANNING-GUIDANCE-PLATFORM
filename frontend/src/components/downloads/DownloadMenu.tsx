"use client";

// The "Download this file" button, which opens a list of file types.
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Download } from "lucide-react";
import { downloadCsv, downloadExcel, printPdf, type DownloadTable } from "@/lib/downloads";

const FILE_TYPES = [
  { label: "PDF", hint: "Choose Save as PDF", save: printPdf },
  { label: "Excel", hint: ".xlsx", save: downloadExcel },
  { label: "CSV", hint: ".csv", save: downloadCsv },
];

type DownloadMenuProps = {
  /** Called when a file type is chosen, so the file always has the latest information. */
  getTable: () => DownloadTable | Promise<DownloadTable>;
  onError: (problem: unknown) => void;
};

export default function DownloadMenu({ getTable, onError }: DownloadMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [empty, setEmpty] = useState(false);

  // Escape or a click anywhere else closes the list
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  async function download(save: (table: DownloadTable) => void | Promise<void>) {
    setOpen(false);
    setBusy(true);
    try {
      const table = await getTable();
      if (table.rows.length === 0) setEmpty(true);
      else await save(table);
    } catch (problem) {
      onError(problem);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={ref} className="relative flex items-center gap-3">
      {empty && (
        <span role="status" className="text-[10px] text-gray-600">Nothing to download yet</span>
      )}
      <button
        type="button"
        aria-expanded={open}
        disabled={busy}
        onClick={() => {
          setEmpty(false);
          setOpen(!open);
        }}
        className="flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-[11px] font-medium text-gray-800 disabled:opacity-60"
      >
        <Download size={12} />
        {busy ? "Preparing..." : "Download this file"}
        <ChevronDown size={12} />
      </button>

      {open && (
        <ul className="absolute right-0 top-full z-20 mt-1 w-full min-w-[170px] rounded-lg border border-gray-200 bg-white p-1 shadow-md">
          {FILE_TYPES.map((type) => (
            <li key={type.label}>
              <button
                type="button"
                onClick={() => download(type.save)}
                className="flex w-full items-center justify-between rounded-md px-3 py-2 text-[11px] font-medium text-gray-800 hover:bg-[#eaf0e6]"
              >
                {type.label}
                <span className="text-[9px] font-normal text-gray-600">{type.hint}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
