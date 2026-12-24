/**
 * Kunuz Al Mihrab design tokens — the single source of truth for colour, type, spacing and motion.
 * Brand direction: Deep Emerald #123F35, Jade #16866C, Warm Gold #D3B77A, Ivory #F6F2E9.
 * Semantic theme colours are checked for WCAG AA contrast in tests.
 */
export const brand = {
  emerald: "#123F35",
  jade: "#16866C",
  gold: "#D3B77A",
  ivory: "#F6F2E9",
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
  /** Reading mode, the default look (owner choice 2026-12-11): quran.com's two beige tones —
   *  #FFF7EA pages, #F0E2CC cards and bars — near-black text and a warm brown for actions. */
  sepia: {
    bg: "#FFF7EA",
    surface: "#F0E2CC",
    surfaceAlt: "#E8D6B8",
    border: "#E3D0AF",
    text: "#1A1612",
    textMuted: "#5E5A55",
    link: "#6B5730",
    primary: "#3F2D0C",
    onPrimary: "#FFF7EA",
    accent: "#6B5730",
    band: "#F0E2CC",
    onBand: "#1A1612",
    focus: "#72603F",
    danger: "#A3291F",
    success: "#2D6A3A",
    quranText: "#0A0806",
    verseMarker: "#72603F",
  },
  /** Light, the site's default (owner choice 2026-12-12): white pages with a fresh emerald tint
   *  on cards and actions, so the site does not feel grey; Quran pages open in reading mode. */
  light: {
    bg: "#FFFFFF",
    surface: "#F2F7F4",
    surfaceAlt: "#E4EFE9",
    border: "#D9E6DF",
    text: "#14211C",
    textMuted: "#56635D",
    link: "#0E6F59",
    primary: "#0F6B56",
    onPrimary: "#FFFFFF",
    accent: "#8A5F12",
    band: "#FFFFFF",
    onBand: "#14211C",
    focus: "#0E6F59",
    danger: "#B42318",
    success: "#1D7044",
    quranText: "#000000",
    verseMarker: "#8A5F12",
  },
  /** Dark: calm charcoal, light text and soft gold. */
  dark: {
    bg: "#1F2125",
    surface: "#292C31",
    surfaceAlt: "#33363C",
    border: "#3E424A",
    text: "#ECECEC",
    textMuted: "#A9AEB7",
    link: "#E0BE78",
    primary: "#E0BE78",
    onPrimary: "#1F2125",
    accent: "#D9B866",
    band: "#1F2125",
    onBand: "#ECECEC",
    focus: "#D9B866",
    danger: "#F0A39A",
    success: "#9ED3A8",
    quranText: "#F5F5F5",
    verseMarker: "#D0AE68",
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
 * Emits CSS custom properties. Reading mode (sepia) is the default look; light and dark apply when
 * the person chooses them ([data-theme=light], [data-theme=dark]).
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
    `:root{${scalar}${colorVars(themes.sepia)}color-scheme:light}`,
    `:root[data-theme=light]{${colorVars(themes.light)}color-scheme:light}`,
    `:root[data-theme=dark]{${colorVars(themes.dark)}color-scheme:dark}`,
  ].join("\n");
}
