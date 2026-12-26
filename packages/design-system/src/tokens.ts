/**
 * Kunuz Al Mihrab design tokens — the single source of truth for colour, type, spacing and motion.
 * Brand (owner choice 2026-12-26): one blue, gold for small touches only, and greys.
 * Semantic theme colours are checked for WCAG AA contrast in tests.
 */
export const brand = {
  blue: "#2450D8",
  /** The dark ground behind the name and the logo. */
  night: "#0B1440",
  /** For lines, dots and the jewel: too light to be read as text on white. */
  gold: "#F7AC1F",
  sky: "#9DB8FF",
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

export type ThemeName = "light" | "dark";

export const themes: Record<ThemeName, ThemeColors> = {
  /** The default, on every page, the Quran included (owner choice 2026-12-26: white pages). */
  light: {
    bg: "#FFFFFF",
    surface: "#F4F6FA",
    surfaceAlt: "#E8ECF5",
    border: "#D9DEEA",
    text: "#171A24",
    textMuted: "#565D6E",
    link: "#1F47C4",
    primary: "#2450D8",
    onPrimary: "#FFFFFF",
    accent: "#1F47C4",
    band: "#FFFFFF",
    onBand: "#171A24",
    focus: "#2450D8",
    danger: "#B42318",
    success: "#1D7044",
    quranText: "#000000",
    verseMarker: "#9A5F00",
  },
  /** Dark: calm grey-blue, light text, the blue made lighter. */
  dark: {
    bg: "#14171F",
    surface: "#1D212B",
    surfaceAlt: "#272C38",
    border: "#363C4B",
    text: "#ECEEF3",
    textMuted: "#A9AFBE",
    link: "#9DB8FF",
    primary: "#9DB8FF",
    onPrimary: "#0B1440",
    accent: "#9DB8FF",
    band: "#14171F",
    onBand: "#ECEEF3",
    focus: "#9DB8FF",
    danger: "#F0A39A",
    success: "#9ED3A8",
    quranText: "#F5F6FA",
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
 * Emits CSS custom properties. Light is the default look; dark applies when the person
 * chooses it ([data-theme=dark]).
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
    `:root[data-theme=dark]{${colorVars(themes.dark)}color-scheme:dark}`,
  ].join("\n");
}
