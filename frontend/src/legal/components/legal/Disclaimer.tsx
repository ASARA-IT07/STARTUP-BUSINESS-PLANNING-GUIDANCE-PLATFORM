import { BRAND_NAME } from "@/legal/config/brand";

export function Disclaimer() {
  return (
    <p
      role="note"
      className="rounded-xl border border-line bg-field px-4 py-3 text-sm text-ink"
    >
      <strong>General guidance only.</strong> {BRAND_NAME} does not give legal,
      tax or financial advice. Check important decisions with the relevant
      authority or a qualified adviser.
    </p>
  );
}
