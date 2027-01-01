// Business colour themes. Every shade is mixed from the chosen colours, the same way the
// original ASARA greens relate. "ob" = onboarding, so these don't clash with Legal's colours.
import { api, sendInOrder } from "./api";
import { accountKey } from "./session";

export const DEFAULT_BRAND = "#335e48";
export const DEFAULT_ACCENT = "#739472";

type Shade = { name: string; original: string; base: "brand" | "accent"; mixWith: "white" | "black"; pct: number };

// pct = how much of the base colour; the rest is white or black.
const SHADES: Shade[] = [
  { name: "ob-brand-383", original: "#1f4d3f", base: "brand", mixWith: "black", pct: 87 },
  { name: "ob-brand-394", original: "#2a4f3c", base: "brand", mixWith: "black", pct: 89 },
  { name: "ob-brand-406", original: "#2f5240", base: "brand", mixWith: "black", pct: 91 },
  { name: "ob-brand-420", original: "#1f5a3d", base: "brand", mixWith: "black", pct: 95 },
  { name: "ob-brand-434", original: "#355a48", base: "brand", mixWith: "black", pct: 98 },
  { name: "ob-brand", original: "#335e48", base: "brand", mixWith: "white", pct: 100 },
  { name: "ob-brand-457", original: "#2a6355", base: "brand", mixWith: "white", pct: 98 },
  { name: "ob-brand-476", original: "#2f6b3f", base: "brand", mixWith: "white", pct: 95 },
  { name: "ob-brand-479", original: "#2f6b4f", base: "brand", mixWith: "white", pct: 94 },
  { name: "ob-brand-486", original: "#3f6b4a", base: "brand", mixWith: "white", pct: 93 },
  { name: "ob-brand-500", original: "#436e58", base: "brand", mixWith: "white", pct: 90 },
  { name: "ob-accent-573", original: "#5b8461", base: "accent", mixWith: "black", pct: 91 },
  { name: "ob-accent-607", original: "#6b8b79", base: "accent", mixWith: "black", pct: 96 },
  { name: "ob-accent", original: "#739472", base: "accent", mixWith: "white", pct: 100 },
  { name: "ob-accent-660", original: "#7c9b86", base: "accent", mixWith: "white", pct: 92 },
  { name: "ob-accent-703", original: "#8aa893", base: "accent", mixWith: "white", pct: 80 },
  { name: "ob-accent-732", original: "#9aaea2", base: "accent", mixWith: "white", pct: 72 },
  { name: "ob-accent-780", original: "#a9bdb1", base: "accent", mixWith: "white", pct: 59 },
  { name: "ob-accent-841", original: "#c3cfbf", base: "accent", mixWith: "white", pct: 43 },
  { name: "ob-accent-857", original: "#c9d4c5", base: "accent", mixWith: "white", pct: 39 },
  { name: "ob-accent-872", original: "#c5dcc8", base: "accent", mixWith: "white", pct: 35 },
  { name: "ob-accent-883", original: "#d3dccd", base: "accent", mixWith: "white", pct: 32 },
  { name: "ob-accent-888", original: "#d3ded0", base: "accent", mixWith: "white", pct: 30 },
  { name: "ob-accent-902", original: "#d7e2da", base: "accent", mixWith: "white", pct: 27 },
  { name: "ob-accent-919", original: "#dfe7dc", base: "accent", mixWith: "white", pct: 22 },
  { name: "ob-accent-924", original: "#dfeadc", base: "accent", mixWith: "white", pct: 21 },
  { name: "ob-accent-925", original: "#e3e8df", base: "accent", mixWith: "white", pct: 20 },
  { name: "ob-accent-926", original: "#dfeadf", base: "accent", mixWith: "white", pct: 20 },
  { name: "ob-accent-932", original: "#e5ebe0", base: "accent", mixWith: "white", pct: 19 },
  { name: "ob-accent-937", original: "#e7ece5", base: "accent", mixWith: "white", pct: 17 },
  { name: "ob-accent-941", original: "#e3efe6", base: "accent", mixWith: "white", pct: 16 },
  { name: "ob-accent-942", original: "#e8ede9", base: "accent", mixWith: "white", pct: 16 },
  { name: "ob-accent-953", original: "#edf1ea", base: "accent", mixWith: "white", pct: 13 },
  { name: "ob-accent-956", original: "#eef2ec", base: "accent", mixWith: "white", pct: 12 },
  { name: "ob-accent-962", original: "#edf5ef", base: "accent", mixWith: "white", pct: 10 },
  { name: "ob-accent-966", original: "#f2f5ef", base: "accent", mixWith: "white", pct: 9 },
  { name: "ob-accent-972", original: "#f2f8ee", base: "accent", mixWith: "white", pct: 8 },
];

export const ORIGINAL_SHADES: Record<string, string> = Object.fromEntries(SHADES.map((s) => [s.name, s.original]));

const AUTO_ACCENT_PCT = 67;

export type Theme = {
  brand: string;
  accent: string | null;
};

export type ResolvedTheme = Theme & {
  vars: Record<string, string>;
  adjustedForReadability: boolean;
};

type Lab = [number, number, number];
const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLinear = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
}

function rgbToHex(rgb: [number, number, number]): string {
  return "#" + rgb.map((c) => Math.round(Math.min(1, Math.max(0, c)) * 255).toString(16).padStart(2, "0")).join("");
}

function toLab(hex: string): Lab {
  const [r, g, b] = hexToRgb(hex).map(toLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function fromLab([L, a, b]: Lab): string {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return rgbToHex([
    fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.707608367 * s),
  ]);
}

function mix(base: string, mixWith: "white" | "black", pct: number): string {
  const a = toLab(base);
  const b = toLab(mixWith === "white" ? "#ffffff" : "#000000");
  const t = pct / 100;
  return fromLab([a[0] * t + b[0] * (1 - t), a[1] * t + b[1] * (1 - t), a[2] * t + b[2] * (1 - t)]);
}

function atPosition(base: string, position: number): string {
  return position <= 100 ? mix(base, "black", position) : mix(base, "white", 200 - position);
}

function contrastWithWhite(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map(toLinear);
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (luminance + 0.05);
}

export function isHexColour(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
}

export function resolveTheme(theme: Theme): ResolvedTheme {
  const brand = theme.brand.toLowerCase();
  const accent = (theme.accent ?? mix(brand, "white", AUTO_ACCENT_PCT)).toLowerCase();
  const vars: Record<string, string> = {};
  let adjustedForReadability = false;

  if (brand === DEFAULT_BRAND && (theme.accent === null || accent === DEFAULT_ACCENT)) {
    return { brand, accent: theme.accent ? accent : null, vars: { ...ORIGINAL_SHADES }, adjustedForReadability };
  }

  for (const shade of SHADES) {
    const base = shade.base === "brand" ? brand : accent;
    let position = shade.mixWith === "black" ? shade.pct : 200 - shade.pct;
    const original = contrastWithWhite(shade.original);
    const isDarkShade = toLab(shade.original)[0] < 0.75;
    const target = isDarkShade ? Math.min(original, 4.5) : original;
    const readable = (colour: string) =>
      isDarkShade ? contrastWithWhite(colour) >= target - 0.05 : contrastWithWhite(colour) <= target + 0.02;

    while (!readable(atPosition(base, position)) && position > 0 && position < 200) {
      position += isDarkShade ? -1 : 1;
      if (isDarkShade && shade.base === "brand") adjustedForReadability = true;
    }
    vars[shade.name] = atPosition(base, position);
  }

  return { brand, accent: theme.accent ? accent : null, vars, adjustedForReadability };
}

const BASE = "asara-theme";

export function loadTheme(): ResolvedTheme | null {
  try {
    const key = accountKey(BASE);
    const raw = key ? window.localStorage.getItem(key) : null;
    if (!raw) return null;
    const saved = JSON.parse(raw) as Partial<Theme>;
    if (!isHexColour(saved.brand)) return null;
    return resolveTheme({ brand: saved.brand, accent: isHexColour(saved.accent) ? saved.accent : null });
  } catch {
    return null;
  }
}

export function saveTheme(theme: ResolvedTheme | null) {
  cacheTheme(theme);
  const colours = theme && { brand: theme.brand, accent: theme.accent };
  sendInOrder("theme", () => api("/me/preferences", { method: "PATCH", body: { theme: colours } }));
}

/** Keeps the worked-out shades in this browser, for the no-flash script. */
export function cacheTheme(theme: ResolvedTheme | null) {
  try {
    const key = accountKey(BASE);
    if (!key) return;
    if (theme) window.localStorage.setItem(key, JSON.stringify(theme));
    else window.localStorage.removeItem(key);
  } catch {
  }
}

export function applyTheme(theme: ResolvedTheme | null) {
  const style = document.documentElement.style;
  for (const shade of SHADES) {
    if (theme) style.setProperty(`--${shade.name}`, theme.vars[shade.name]);
    else style.removeProperty(`--${shade.name}`);
  }
}

export function applySavedTheme() {
  applyTheme(loadTheme());
}

// Runs in <head> before the page draws, so a saved theme doesn't flash green first.
export const THEME_BOOT_SCRIPT = `(function(){try{var e=localStorage.getItem("asara-session");if(!e||!localStorage.getItem("asara-token"))return;var t=JSON.parse(localStorage.getItem("asara-theme:"+e)||"null");if(!t||!t.vars)return;var s=document.documentElement.style;for(var k in t.vars){if(/^ob-(brand|accent)(-\\d+)?$/.test(k)&&/^#[0-9a-f]{6}$/i.test(t.vars[k]))s.setProperty("--"+k,t.vars[k]);}}catch(_){}})();`;
