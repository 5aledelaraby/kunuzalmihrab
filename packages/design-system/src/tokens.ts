/**
 * Kunuz Al Mihrab design tokens — the single source of truth for colour, type, spacing and motion.
 * Brand (owner choice 2026-12-26): emerald, gold for small touches only, and greys.
 * Semantic theme colours are checked for WCAG AA contrast in tests.
 */
export const brand = {
  /** The home page's ground, from its top to its foot. White words are readable on all of it. */
  emerald: "#0D8374",
  deep: "#075C54",
  /** The dark ground behind the name and the logo. */
  night: "#04332E",
  /** For lines, dots and the jewel: too light to be read as text on white. */
  gold: "#F7AC1F",
  /** The emerald of the dark look. */
  mint: "#6FD3C3",
} as const;

export interface ThemeColors {
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  /** Links and interactive text on bg/surface. */
  link: string;
  primary: string;
  onPrimary: string;
  accent: string;
  /** Text drawn on the hero / header band. */
  band: string;
  onBand: string;
  focus: string;
  danger: string;
  success: string;
  quranText: string;
  verseMarker: string;
}

export type ThemeName = "sepia" | "light" | "dark";

export const themes: Record<ThemeName, ThemeColors> = {
  /** The reading look, on Quran and book pages for whoever chooses «auto»: warm cream pages, with the emerald
   *  for actions. */
  sepia: {
    bg: "#FFF9EE",
    surface: "#F7EEDD",
    surfaceAlt: "#EFE3CC",
    border: "#E2D5BA",
    text: "#1A1612",
    textMuted: "#5C574E",
    link: "#075C54",
    primary: "#08665C",
    onPrimary: "#FFFFFF",
    accent: "#075C54",
    band: "#FFF9EE",
    onBand: "#1A1612",
    focus: "#08665C",
    danger: "#A3291F",
    success: "#1F6A3C",
    quranText: "#0A0806",
    verseMarker: "#855200",
  },
  /** The default, on every page, the Quran included. Soft white and dark-grey words (owner choice
   *  2026-12-27: #FAFBFA instead of plain white, #1F2A28 instead of black). */
  light: {
    bg: "#FAFBFA",
    surface: "#F3F7F6",
    surfaceAlt: "#E5EEEC",
    border: "#D5E0DD",
    text: "#1F2A28",
    textMuted: "#52605D",
    link: "#075C54",
    primary: "#08665C",
    onPrimary: "#FFFFFF",
    accent: "#075C54",
    band: "#FAFBFA",
    onBand: "#1F2A28",
    focus: "#08665C",
    danger: "#B42318",
    success: "#1D7044",
    quranText: "#000000",
    verseMarker: "#9A5F00",
  },
  /** Dark: calm grey, light text, the emerald made lighter. */
  dark: {
    bg: "#111716",
    surface: "#1A2220",
    surfaceAlt: "#242E2B",
    border: "#33403D",
    text: "#ECF1EF",
    textMuted: "#A7B4B0",
    link: "#6FD3C3",
    primary: "#6FD3C3",
    onPrimary: "#04332E",
    accent: "#6FD3C3",
    band: "#111716",
    onBand: "#ECF1EF",
    focus: "#6FD3C3",
    danger: "#F0A39A",
    success: "#9ED3A8",
    quranText: "#F4F8F7",
    verseMarker: "#F0B94A",
  },
};

export const typography = {
  fontArabic: '"IBM Plex Sans Arabic", "Noto Sans Arabic", system-ui, sans-serif',
  fontLatin: '"Inter Variable", "Inter Fallback", system-ui, sans-serif',
  /** Quran text needs a Quranic typeface; see ADR-0004. */
  fontQuran: '"Amiri Quran", "Amiri", "Noto Naskh Arabic", serif',
  scale: {
    xs: "0.75rem",
    sm: "0.875rem",
    md: "1rem",
    lg: "1.125rem",
    xl: "1.375rem",
    "2xl": "1.75rem",
    "3xl": "2.25rem",
  },
  leading: { tight: "1.3", normal: "1.65", quran: "2.3" },
} as const;

export const space = {
  "0": "0",
  "1": "0.25rem",
  "2": "0.5rem",
  "3": "0.75rem",
  "4": "1rem",
  "5": "1.5rem",
  "6": "2rem",
  "7": "3rem",
  "8": "4rem",
} as const;

export const radius = { sm: "8px", md: "14px", lg: "22px", pill: "999px" } as const;
export const shadow = {
  sm: "0 1px 2px rgb(0 0 0 / 0.12)",
  md: "0 8px 24px rgb(0 0 0 / 0.18)",
  lg: "0 20px 50px rgb(0 0 0 / 0.35)",
} as const;
export const breakpoints = { sm: 480, md: 768, lg: 1024, xl: 1280 } as const;
export const layout = { contentMax: "72rem", readingMax: "48rem", touchTarget: "44px" } as const;
export const motion = { fast: "120ms", normal: "200ms", easing: "cubic-bezier(.2,.7,.2,1)" } as const;

const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

function colorVars(c: ThemeColors): string {
  return Object.entries(c)
    .map(([k, v]) => `--color-${kebab(k)}:${v};`)
    .join("");
}

/**
 * Emits CSS custom properties. Light is the default look; the reading look and dark apply when the person
 * chooses them ([data-theme=sepia], [data-theme=dark]).
 */
export function tokensToCss(): string {
  const scalar = [
    ...Object.entries(typography.scale).map(([k, v]) => `--text-${k}:${v};`),
    ...Object.entries(typography.leading).map(([k, v]) => `--leading-${k}:${v};`),
    `--font-arabic:${typography.fontArabic};`,
    `--font-latin:${typography.fontLatin};`,
    `--font-quran:${typography.fontQuran};`,
    ...Object.entries(space).map(([k, v]) => `--space-${k}:${v};`),
    ...Object.entries(radius).map(([k, v]) => `--radius-${k}:${v};`),
    ...Object.entries(shadow).map(([k, v]) => `--shadow-${k}:${v};`),
    `--content-max:${layout.contentMax};--reading-max:${layout.readingMax};--touch:${layout.touchTarget};`,
    `--motion-fast:${motion.fast};--motion-normal:${motion.normal};--easing:${motion.easing};`,
  ].join("");
  return [
    `:root{${scalar}${colorVars(themes.light)}--color-gold:${brand.gold};--color-night:${brand.night};color-scheme:light}`,
    `:root[data-theme=sepia]{${colorVars(themes.sepia)}}`,
    `:root[data-theme=dark]{${colorVars(themes.dark)}color-scheme:dark}`,
  ].join("\n");
}
