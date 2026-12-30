"use client";

// Settings → Appearance: pick the business colours used across the signed-in pages.
// Changes show on the whole page straight away (a live preview); "Save" keeps them,
// leaving without saving puts the saved colours back.
import { useEffect, useMemo, useState } from "react";
import {
  DEFAULT_ACCENT,
  DEFAULT_BRAND,
  applySavedTheme,
  applyTheme,
  isHexColour,
  loadTheme,
  resolveTheme,
  saveTheme,
} from "@/lib/onboarding/theme";

type AccentMode = "auto" | "custom";

export function AppearanceSettings() {
  const [initial] = useState(loadTheme); // the saved colours, read once
  const [brand, setBrand] = useState(initial?.brand ?? DEFAULT_BRAND);
  const [mode, setMode] = useState<AccentMode>(initial?.accent ? "custom" : "auto");
  const [accent, setAccent] = useState(initial?.accent ?? DEFAULT_ACCENT);
  const [saved, setSaved] = useState(false);

  const isDefault = brand === DEFAULT_BRAND && (mode === "auto" || accent === DEFAULT_ACCENT);
  const theme = useMemo(
    () => resolveTheme({ brand, accent: mode === "custom" ? accent : null }),
    [brand, mode, accent],
  );

  // Live preview on the whole page.
  useEffect(() => {
    applyTheme(isDefault ? null : theme);
  }, [theme, isDefault]);

  // Leaving the tab without saving: back to what was saved.
  useEffect(() => () => applySavedTheme(), []);

  function edit(fn: () => void) {
    fn();
    setSaved(false);
  }

  function handleSave() {
    saveTheme(isDefault ? null : theme);
    setSaved(true);
  }

  function handleReset() {
    edit(() => {
      setBrand(DEFAULT_BRAND);
      setMode("auto");
      setAccent(DEFAULT_ACCENT);
    });
  }

  return (
    <>
      <h2 className="text-sm font-semibold text-ob-brand-406">Appearance</h2>
      <div className="mt-3 rounded-xl bg-white px-10 py-7 shadow-sm">
        <div className="grid gap-8 md:grid-cols-2">
          <div className="space-y-6">
            <ColourField
              id="brand-colour"
              label="Business colour"
              hint="Buttons, headings and the selected menu item."
              value={brand}
              onChange={(v) => edit(() => setBrand(v))}
            />

            <fieldset>
              <legend className="text-sm font-medium text-[#27272a]">Secondary colour</legend>
              <p className="mt-1 text-xs text-[#5f6b63]">Backgrounds, borders and highlights.</p>
              <div className="mt-3 space-y-2">
                <ModeOption
                  checked={mode === "auto"}
                  onSelect={() => edit(() => setMode("auto"))}
                  title="Automatic"
                  detail="Lighter shades of your business colour"
                />
                <ModeOption
                  checked={mode === "custom"}
                  onSelect={() => edit(() => setMode("custom"))}
                  title="Choose my own"
                  detail="A second colour for the lighter parts"
                />
              </div>
              {mode === "custom" && (
                <div className="mt-4">
                  <ColourField
                    id="accent-colour"
                    label="Secondary colour"
                    value={accent}
                    onChange={(v) => edit(() => setAccent(v))}
                  />
                </div>
              )}
            </fieldset>

            {theme.adjustedForReadability && !isDefault && (
              <p role="status" className="rounded-md bg-[#fbf5df] px-3 py-2 text-xs text-[#6b5a1e]">
                Your colour is quite light, so text and buttons use a slightly darker version of it to stay
                easy to read.
              </p>
            )}
          </div>

          <Preview />
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleSave}
            className="rounded-md bg-ob-brand px-4 py-2 text-[13px] font-semibold text-white hover:bg-ob-brand-394 focus:outline-none focus-visible:ring-2 focus-visible:ring-ob-brand focus-visible:ring-offset-2"
          >
            Save colours
          </button>
          <button
            type="button"
            onClick={handleReset}
            disabled={isDefault}
            className="rounded-md border border-ob-accent-732 bg-white px-4 py-2 text-[13px] font-semibold text-ob-brand-406 hover:bg-ob-accent-972 focus:outline-none focus-visible:ring-2 focus-visible:ring-ob-brand disabled:cursor-not-allowed disabled:opacity-50"
          >
            Reset to ASARA green
          </button>
          <p aria-live="polite" className="text-sm font-semibold text-ob-brand-476">
            {saved ? "Colours saved." : ""}
          </p>
        </div>
      </div>
    </>
  );
}

/** A colour wheel (the browser's colour picker) plus a box to type a hex code. */
function ColourField({
  id,
  label,
  hint,
  value,
  onChange,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [text, setText] = useState(value);
  const [lastValue, setLastValue] = useState(value);
  // The picker (or Reset) changed the colour: show it in the text box too.
  if (value !== lastValue) {
    setLastValue(value);
    setText(value);
  }
  const textValid = isHexColour(text.startsWith("#") ? text : `#${text}`);

  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-[#27272a]">
        {label}
      </label>
      {hint && <p className="mt-1 text-xs text-[#5f6b63]">{hint}</p>}
      <div className="mt-2 flex items-center gap-3">
        <input
          id={id}
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value.toLowerCase())}
          className="h-10 w-14 cursor-pointer rounded-md border border-ob-accent-732 bg-white p-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-ob-brand"
        />
        <input
          type="text"
          aria-label={`${label} hex code`}
          value={text}
          maxLength={7}
          spellCheck={false}
          onChange={(e) => {
            const next = e.target.value.trim();
            setText(next);
            const hex = (next.startsWith("#") ? next : `#${next}`).toLowerCase();
            if (isHexColour(hex)) onChange(hex);
          }}
          aria-invalid={!textValid}
          className="w-28 rounded-md border border-ob-accent-732 px-3 py-2 font-mono text-sm text-[#27272a] focus:outline-none focus-visible:ring-2 focus-visible:ring-ob-brand aria-[invalid=true]:border-[#c0473b]"
        />
      </div>
      {!textValid && <p className="mt-1 text-xs text-[#b3261e]">Use a 6-digit hex code, like #335e48</p>}
    </div>
  );
}

function ModeOption({
  checked,
  onSelect,
  title,
  detail,
}: {
  checked: boolean;
  onSelect: () => void;
  title: string;
  detail: string;
}) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ob-brand ${
        checked ? "border-ob-brand bg-ob-accent-972" : "border-ob-accent-857 hover:bg-ob-accent-966"
      }`}
    >
      <input type="radio" name="accent-mode" checked={checked} onChange={onSelect} className="mt-1 accent-ob-brand" />
      <span>
        <span className="block text-sm font-medium text-ob-brand-406">{title}</span>
        <span className="block text-xs text-[#5f6b63]">{detail}</span>
      </span>
    </label>
  );
}

/** A small sample of the pages in the chosen colours (the whole page also changes live). */
function Preview() {
  return (
    <div aria-hidden="true" className="rounded-xl border border-ob-accent-857 bg-ob-accent-932 p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-ob-accent-607">Preview</p>
      <div className="mt-3 rounded-xl bg-white p-5 shadow-sm">
        <p className="text-base font-semibold text-ob-brand-406">Your next step</p>
        <p className="mt-1 text-sm text-[#5f6b63]">Register your business name</p>
        <div className="mt-4 h-2 rounded-full bg-ob-accent-902">
          <div className="h-2 w-2/3 rounded-full bg-ob-accent" />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="rounded-full bg-ob-accent-941 px-3 py-1 text-xs font-medium text-ob-brand-457">In progress</span>
          <span className="rounded-full border border-ob-accent-780 px-3 py-1 text-xs text-ob-brand-500">Legal</span>
        </div>
        <div className="mt-5 flex gap-2">
          <span className="rounded-md bg-ob-brand px-4 py-2 text-[13px] font-semibold text-white">Continue</span>
          <span className="rounded-md border border-ob-accent-732 px-4 py-2 text-[13px] font-semibold text-ob-brand-406">
            Later
          </span>
        </div>
      </div>
    </div>
  );
}
