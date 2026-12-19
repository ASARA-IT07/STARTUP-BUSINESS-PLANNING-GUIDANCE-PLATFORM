"use client";

import { useId, useState, type ComponentProps } from "react";

const CONTROL =
  "w-full min-h-10 rounded-xl border border-field-border bg-field px-3 py-2 text-sm text-ink placeholder:text-muted focus:bg-white aria-invalid:border-danger";

interface FieldProps {
  label: string;
  error?: string;
  hint?: string;
}

function Field({
  id,
  label,
  error,
  hint,
  children,
}: FieldProps & { id: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-semibold text-heading">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-muted">{hint}</p>}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

const describe = (id: string, error?: string) => ({
  id,
  "aria-invalid": Boolean(error),
  "aria-describedby": error ? `${id}-error` : undefined,
});

export function TextField({
  label,
  error,
  hint,
  ...props
}: FieldProps & ComponentProps<"input">) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <input className={CONTROL} {...props} {...describe(id, error)} />
    </Field>
  );
}

export function DatePicker(props: FieldProps & ComponentProps<"input">) {
  return <TextField {...props} type="date" />;
}

export function SearchInput(props: FieldProps & ComponentProps<"input">) {
  return <TextField {...props} type="search" />;
}

export function TextArea({
  label,
  error,
  hint,
  maxLength = 500,
  onChange,
  defaultValue,
  ...props
}: FieldProps & ComponentProps<"textarea">) {
  const id = useId();
  const [length, setLength] = useState(String(defaultValue ?? "").length);
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <textarea
        className={CONTROL}
        rows={4}
        maxLength={maxLength}
        defaultValue={defaultValue}
        onChange={(event) => {
          setLength(event.target.value.length);
          onChange?.(event);
        }}
        {...props}
        {...describe(id, error)}
      />
      <p className="text-right text-xs text-muted">
        {props.value === undefined ? length : String(props.value).length}/
        {maxLength}
      </p>
    </Field>
  );
}

export function Select({
  label,
  error,
  hint,
  options,
  ...props
}: FieldProps &
  ComponentProps<"select"> & { options: { value: string; label: string }[] }) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <select className={CONTROL} {...props} {...describe(id, error)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function Checkbox({
  label,
  ...props
}: { label: string } & ComponentProps<"input">) {
  return (
    <label className="flex min-h-8 items-center gap-2 text-sm">
      <input type="checkbox" className="size-4 accent-brand" {...props} />
      {label}
    </label>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex items-center gap-2 text-sm"
    >
      <span
        aria-hidden="true"
        className={`flex h-6 w-11 items-center rounded-full p-0.5 transition ${checked ? "justify-end bg-brand" : "justify-start bg-line"}`}
      >
        <span className="size-5 rounded-full bg-white shadow" />
      </span>
      {label}
    </button>
  );
}

export function FilterChips({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className={`min-h-8 rounded-full border px-3 text-sm ${option === value ? "border-brand-soft bg-brand-soft text-white" : "border-line bg-white text-brand-text"}`}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

export function FormSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="space-y-3 rounded-xl border border-line-soft p-4">
      <legend className="px-1 text-sm font-bold text-heading">{title}</legend>
      {children}
    </fieldset>
  );
}
