export const MAX_PREVIEW_FILE_SIZE = 10 * 1024 * 1024;
export const SUPPORTED_DOCUMENT_EXTENSIONS = [
  ".pdf",
  ".doc",
  ".docx",
  ".png",
  ".jpg",
  ".jpeg",
];

export type UploadFileInfo = {
  name: string;
  size: number;
};

export function validateUploadFile(
  file: UploadFileInfo,
): string | null {
  const extension = file.name
    .slice(file.name.lastIndexOf("."))
    .toLowerCase();

  if (!SUPPORTED_DOCUMENT_EXTENSIONS.includes(extension)) {
    return "Choose a PDF, DOC, DOCX, PNG, JPG, or JPEG file.";
  }
  if (file.size <= 0) {
    return "The selected file is empty.";
  }
  if (file.size > MAX_PREVIEW_FILE_SIZE) {
    return "Files must be 10 MB or smaller.";
  }
  return null;
}
