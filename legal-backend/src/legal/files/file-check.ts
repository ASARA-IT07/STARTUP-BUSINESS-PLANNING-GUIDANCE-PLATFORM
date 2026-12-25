// The same limits as the frontend's types/evidence.ts, plus a look inside the
// file: a name alone says nothing about what it holds. This is not a virus scan.
export const MAX_BYTES = 10 * 1024 * 1024;

export interface UploadedFileData {
  originalname: string;
  buffer: Buffer;
  size: number;
}

export type FileType = "pdf" | "jpg" | "png" | "docx" | "txt";

export const MIME: Record<FileType, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  png: "image/png",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
};

function isText(data: Buffer) {
  if (data.includes(0)) return false;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(data);
    return true;
  } catch {
    return false;
  }
}

const starts = (data: Buffer, ...bytes: number[]) =>
  bytes.every((byte, i) => data[i] === byte);

const LOOKS_LIKE: Record<FileType, (data: Buffer) => boolean> = {
  pdf: (d) => d.subarray(0, 5).toString("latin1") === "%PDF-",
  jpg: (d) => starts(d, 0xff, 0xd8, 0xff),
  png: (d) => starts(d, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a),
  // A DOCX is a ZIP that holds these two entries.
  docx: (d) =>
    starts(d, 0x50, 0x4b, 0x03, 0x04) &&
    d.includes("[Content_Types].xml") &&
    d.includes("word/"),
  txt: isText,
};

// Keeps only the last part of a name, without control characters.
export const safeName = (name: string) =>
  (name.split(/[\\/]/).pop() ?? "")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f"]/g, "")
    .slice(-150) || "file";

export function checkFile(
  file: UploadedFileData | undefined,
  allowed: FileType[],
): { type: FileType; name: string } | { error: string } {
  if (!file) return { error: "Choose a file." };
  const name = safeName(file.originalname);
  const extension = name.includes(".")
    ? name.split(".").pop()!.toLowerCase()
    : "";
  const type = allowed.find(
    (t) => t === (extension === "jpeg" ? "jpg" : extension),
  );
  const list = allowed.map((t) => t.toUpperCase()).join(", ");
  if (!type) return { error: `Use one of these file types: ${list}.` };
  if (file.size === 0) return { error: "This file is empty." };
  if (file.size > MAX_BYTES) return { error: "The file is larger than 10 MB." };
  if (!LOOKS_LIKE[type](file.buffer))
    return { error: "The file's contents do not match its name." };
  return { type, name };
}
