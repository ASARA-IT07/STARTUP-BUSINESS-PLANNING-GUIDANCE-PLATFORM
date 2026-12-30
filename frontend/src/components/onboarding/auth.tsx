// Pieces shared by the Sign up and Log in pages (onboarding module only).
import { CircleAlert } from "lucide-react";

export function GreenPanel() {
  return (
    <section className="hidden items-center bg-ob-accent-607 px-12 md:flex">
      <div>
        <h2 className="max-w-md text-3xl font-semibold text-ob-accent-872">
          From idea to a costed, compliant plan.
        </h2>
        <ul className="mt-6 space-y-4 text-sm text-ob-accent-926">
          {[
            "Personalised to your business type",
            "Know your break-even before you spend",
            "Guidance grounded in official sources",
          ].map((point) => (
            <li key={point} className="flex items-center gap-3">
              <span className="size-4 rounded-full border-2 border-ob-accent-872" />
              {point}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

type FieldProps = {
  label: string;
  name: string;
  type: string;
  placeholder: string;
  hint?: string; // grey note shown under the field
  defaultValue?: string; // starting value, e.g. saved details on Settings
  error?: string;
  /** Red border without a message under the field (e.g. wrong login details). */
  invalid?: boolean;
  autoComplete?: string;
  onChange?: () => void;
};

export function Field({
  label,
  name,
  type,
  placeholder,
  hint,
  defaultValue,
  error,
  invalid,
  autoComplete,
  onChange,
}: FieldProps) {
  const errorId = `${name}-error`;
  const hintId = `${name}-hint`;
  const describedBy = [hint ? hintId : "", error ? errorId : ""].filter(Boolean).join(" ") || undefined;
  const showRed = Boolean(error) || Boolean(invalid);

  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block text-sm font-medium text-ob-brand-406">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        placeholder={placeholder}
        defaultValue={defaultValue}
        autoComplete={autoComplete}
        onChange={onChange}
        aria-invalid={showRed ? true : undefined}
        aria-describedby={describedBy}
        className={`w-full rounded-md border px-3 py-2.5 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:ring-2 ${
          showRed
            ? "border-[#c0473b] focus:border-[#c0473b] focus:ring-[#c0473b]/20"
            : "border-ob-accent-780 focus:border-ob-brand focus:ring-ob-brand/20"
        }`}
      />
      {hint && !error && (
        <p id={hintId} className="mt-1.5 text-xs text-gray-500">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1.5 flex items-center gap-1.5 text-xs text-[#b3261e]">
          <CircleAlert size={14} aria-hidden="true" className="shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
