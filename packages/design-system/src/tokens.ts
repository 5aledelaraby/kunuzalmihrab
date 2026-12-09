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

export const themes: Record<"light" | "dark", ThemeColors> = {
  light: {
    bg: "#F4F6F4",
    surface: "#FFFFFF",
    surfaceAlt: "#E9EFEC",
    border: "#D8E1DC",
    text: "#0E1A16",
    textMuted: "#4F5F58",
    link: "#0B7A5E",
    primary: "#0C7C60",
    onPrimary: "#FFFFFF",
    accent: "#8A6A22",
    band: "#0A1612",
    onBand: "#F2F6F4",
    focus: "#B07D12",
    danger: "#A8322D",
    success: "#1C6B3F",
    quranText: "#0B1A15",
    verseMarker: "#8A6A22",
  },
  /** The default look (owner choice 2026-12-10): dark, modern, emerald and gold accents. */
  dark: {
    bg: "#070F0D",
    surface: "#0E1A16",
    surfaceAlt: "#14241F",
    border: "#21352E",
    text: "#ECF3EF",
    textMuted: "#9BB0A7",
    link: "#4FE0B4",
    primary: "#2ED3A2",
    onPrimary: "#03130D",
    accent: "#E6C47E",
    band: "#070F0D",
    onBand: "#ECF3EF",
    focus: "#E6C47E",
    danger: "#F08A84",
    success: "#7ED6A2",
    quranText: "#F6F1E4",
    verseMarker: "#E6C47E",
  },
};

export const typography = {
  fontArabic: '"IBM Plex Sans Arabic", "Noto Sans Arabic", system-ui, sans-serif',
  fontLatin: '"Inter Variable", "Inter", system-ui, sans-serif',
  /** Quran text needs a Quranic typeface; see ADR-0004. */
  fontQuran: '"Amiri Quran", "Amiri", "Noto Naskh Arabic", serif',
  scale: {
    xs: "0.8125rem",
    sm: "0.9375rem",
    md: "1.0625rem",
    lg: "1.25rem",
    xl: "1.5rem",
    "2xl": "2rem",
    "3xl": "2.75rem",
  },
  leading: { tight: "1.3", normal: "1.7", quran: "2.35" },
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
 * Emits CSS custom properties. Dark is the default look; light applies only when the person
 * chooses it ([data-theme=light]).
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
    `:root{${scalar}${colorVars(themes.dark)}color-scheme:dark}`,
    `:root[data-theme=light]{${colorVars(themes.light)}color-scheme:light}`,
  ].join("\n");
}
