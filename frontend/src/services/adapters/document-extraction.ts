import type { DocumentCategory, DocumentMetadata } from "@/types/documents";

export type MetadataSuggestion = Pick<
  DocumentMetadata,
  | "title"
  | "category"
  | "issuingAuthority"
  | "publicationDate"
  | "effectiveDate"
  | "expiryDate"
  | "sourceClassification"
  | "summary"
  | "provisions"
> & {
  label: "FILENAME_SUGGESTION_ONLY";
  explanation: string;
};

const categoryHints: Array<[string[], DocumentCategory]> = [
  [["bank", "statement"], "BANK"],
  [["registration", "register"], "REGISTRATION"],
  [["licence", "license"], "LICENCE"],
  [["tax"], "TAX"],
  [["act"], "ACT"],
  [["regulation"], "REGULATION"],
  [["circular"], "CIRCULAR"],
  [["guideline"], "GUIDELINE"],
  [["notice"], "LEGAL_NOTICE"],
];

export async function suggestMetadataFromFileName(
  fileName: string,
): Promise<MetadataSuggestion> {
  await new Promise<void>((resolve) => window.setTimeout(resolve, 450));

  const title = fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .trim();
  const normalizedName = fileName.toLocaleLowerCase();
  const category =
    categoryHints.find(([keywords]) =>
      keywords.some((keyword) => normalizedName.includes(keyword)),
    )?.[1] ?? "";
  const authorityMatch = fileName.match(
    /authority[-_]([a-z0-9-]+?)(?=-(?:published|effective|expiry)-|[._]|$)/i,
  );

  return {
    title,
    category,
    issuingAuthority: authorityMatch?.[1].replace(/[-_]+/g, " ") ?? "",
    publicationDate: getNamedDate(fileName, "published"),
    effectiveDate: getNamedDate(fileName, "effective"),
    expiryDate: getNamedDate(fileName, "expiry"),
    sourceClassification: "",
    summary: "",
    provisions: [],
    label: "FILENAME_SUGGESTION_ONLY",
    explanation:
      "Suggestions are based on the filename only. Document contents are not read.",
  };
}

function getNamedDate(fileName: string, marker: string): string {
  const match = fileName.match(
    new RegExp(`${marker}[-_](\\d{4}-\\d{2}-\\d{2})`, "i"),
  );
  if (!match) {
    return "";
  }
  const date = new Date(`${match[1]}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) &&
    date.toISOString().slice(0, 10) === match[1]
    ? match[1]
    : "";
}
