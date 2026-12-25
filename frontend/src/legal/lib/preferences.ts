// How the app looks and behaves on this device. Saved in the browser only; the
// server knows nothing about it, and it holds no business data.
export const PREFERENCES_KEY = "nova.preferences";

export const THEMES = ["light", "dark", "system"] as const;
export const TEXT_SIZES = ["normal", "large"] as const;

export interface Preferences {
  theme: (typeof THEMES)[number];
  textSize: (typeof TEXT_SIZES)[number];
  reduceMotion: boolean;
  // Preview settings: saved, but nothing sends notifications by them yet.
  deadlineReminders: boolean;
  reviewUpdates: boolean;
}

export const DEFAULT_PREFERENCES: Preferences = {
  theme: "system",
  textSize: "normal",
  reduceMotion: false,
  deadlineReminders: true,
  reviewUpdates: true,
};

// Anything missing or unexpected falls back to its default.
export function parsePreferences(raw: string | null): Preferences {
  let saved: Partial<Record<keyof Preferences, unknown>> = {};
  try {
    saved = JSON.parse(raw ?? "{}") ?? {};
  } catch {
    // Unreadable: use the defaults.
  }
  const oneOf = <T>(list: readonly T[], value: unknown, fallback: T) =>
    list.includes(value as T) ? (value as T) : fallback;
  const flag = (value: unknown, fallback: boolean) =>
    typeof value === "boolean" ? value : fallback;
  const d = DEFAULT_PREFERENCES;
  return {
    theme: oneOf(THEMES, saved.theme, d.theme),
    textSize: oneOf(TEXT_SIZES, saved.textSize, d.textSize),
    reduceMotion: flag(saved.reduceMotion, d.reduceMotion),
    deadlineReminders: flag(saved.deadlineReminders, d.deadlineReminders),
    reviewUpdates: flag(saved.reviewUpdates, d.reviewUpdates),
  };
}

export function resolveTheme(
  theme: Preferences["theme"],
  systemDark: boolean,
): "light" | "dark" {
  if (theme === "system") return systemDark ? "dark" : "light";
  return theme;
}

// The element around every Legal page. The other modules are outside it.
export const LEGAL_ROOT_ID = "legal-root";

// The attributes that theme.css reacts to.
export function applyPreferences(
  preferences: Preferences,
  root: { dataset: DOMStringMap },
  systemDark: boolean,
) {
  root.dataset.theme = resolveTheme(preferences.theme, systemDark);
  root.dataset.text = preferences.textSize;
  root.dataset.motion = preferences.reduceMotion ? "reduced" : "full";
}

// Runs at the start of the Legal element, before the first paint, so a dark page
// never flashes light. It repeats the rules above in plain JavaScript; a test keeps the two in step.
export const PREFERENCES_SCRIPT = `(function(){var p={};try{p=JSON.parse(localStorage.getItem("${PREFERENCES_KEY}"))||{}}catch(e){}var d=p.theme==="dark";if(p.theme!=="dark"&&p.theme!=="light"){try{d=matchMedia("(prefers-color-scheme: dark)").matches}catch(e){}}var s=document.getElementById("${LEGAL_ROOT_ID}").dataset;s.theme=d?"dark":"light";s.text=p.textSize==="large"?"large":"normal";s.motion=p.reduceMotion===true?"reduced":"full"})()`;
