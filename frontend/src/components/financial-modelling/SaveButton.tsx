// The Save button of a form. It turns light green and says "Saved" until something changes.
export default function SaveButton({ saving, saved }: { saving: boolean; saved: boolean }) {
  return (
    <button
      type="submit"
      disabled={saving}
      className={`rounded-lg px-5 py-2.5 font-semibold transition-colors disabled:opacity-60 ${
        saved ? "bg-[#bfe5c5] text-[#1f5136]" : "bg-[#1f5136] text-white"
      }`}
    >
      <span aria-live="polite">{saving ? "Saving..." : saved ? "Saved" : "Save"}</span>
    </button>
  );
}
