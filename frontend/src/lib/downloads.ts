// Saves a table of information as a PDF, Excel or CSV file.

export type DownloadTable = {
  fileName: string; // without the ending, e.g. "products"
  title: string;
  headings: string[];
  rows: (string | number)[][];
};

function saveFile(blob: Blob, fileName: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  link.click();
  // The browser needs a moment to start saving before the address is removed
  window.setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

export function downloadCsv({ fileName, headings, rows }: DownloadTable) {
  const cell = (value: string | number) => {
    if (typeof value === "number") return String(value);
    // Excel would run text like "=1+1" as a formula, so a ' is put in front
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const csv = [headings, ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
  // The first character tells Excel that the file can hold Sinhala and Tamil letters
  saveFile(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }), `${fileName}.csv`);
}

export async function downloadExcel({ fileName, headings, rows }: DownloadTable) {
  // Loaded only when someone asks for an Excel file
  const { default: writeExcelFile } = await import("write-excel-file/browser");
  const data = [
    headings.map((heading) => ({ value: heading, fontWeight: "bold" as const })),
    ...rows,
  ];
  const columns = headings.map((heading, i) => ({
    width: Math.min(40, Math.max(heading.length, ...rows.map((row) => String(row[i]).length)) + 2),
  }));
  saveFile(await writeExcelFile(data, { columns }).toBlob(), `${fileName}.xlsx`);
}

/** Opens the browser's print window, where "Save as PDF" makes the file. */
export function printPdf({ fileName, title, headings, rows }: DownloadTable) {
  const frame = document.createElement("iframe"); // a hidden page with only the table
  // Moved out of sight instead of hidden: some browsers print a hidden page as blank
  frame.style.cssText = "position:fixed;width:0;height:0;border:0";
  frame.setAttribute("aria-hidden", "true");
  document.body.append(frame);
  const page = frame.contentDocument!;

  const style = page.createElement("style");
  style.textContent = `
    @page { size: A4 landscape; margin: 12mm; }
    body { font-family: Arial, sans-serif; color: #1f2937; }
    h1 { font-size: 16px; color: #1f4d36; }
    table { width: 100%; border-collapse: collapse; font-size: 9px; }
    th, td { border: 1px solid #d1d5db; padding: 5px; text-align: left; overflow-wrap: anywhere; }
    th { background: #eaf0e6; print-color-adjust: exact; }
    tr { break-inside: avoid; }`;
  page.head.append(style);

  const heading = page.createElement("h1");
  heading.textContent = title;
  const table = page.createElement("table");
  const addRow = (parent: HTMLElement, tag: "th" | "td", cells: (string | number)[]) => {
    const row = page.createElement("tr");
    for (const value of cells) {
      const cell = page.createElement(tag);
      cell.textContent = typeof value === "number" ? value.toLocaleString("en-US") : value;
      row.append(cell);
    }
    parent.append(row);
  };
  addRow(table.createTHead(), "th", headings);
  const body = table.createTBody();
  rows.forEach((row) => addRow(body, "td", row));
  page.body.append(heading, table);

  // The browser suggests the page title as the file name
  const pageTitle = document.title;
  frame.contentWindow!.addEventListener("afterprint", () => {
    document.title = pageTitle;
    frame.remove();
  });
  document.title = fileName;
  page.title = fileName;
  frame.contentWindow!.focus();
  frame.contentWindow!.print();
}
