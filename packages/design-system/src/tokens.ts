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
  /** The default look (owner choice 2026-12-11): light and calm, like quran.com — white pages, soft
   *  blue-grey surfaces, navy text, a quiet blue for links and the gold of the brand for accents. */
  light: {
    bg: "#FFFFFF",
    surface: "#F5F7FA",
    surfaceAlt: "#EAEFF5",
    border: "#DFE5ED",
    text: "#1B2333",
    textMuted: "#5B6577",
    link: "#2A60C2",
    primary: "#1E3A6B",
    onPrimary: "#FFFFFF",
    accent: "#8A681E",
    band: "#EEF2F7",
    onBand: "#14213A",
    focus: "#2A60C2",
    danger: "#B42318",
    success: "#1D7044",
    quranText: "#14203A",
    verseMarker: "#8A681E",
  },
  /** Night mode (the moon button): calm dark grey, soft blue and muted gold. */
  dark: {
    bg: "#1A1C20",
    surface: "#23262B",
    surfaceAlt: "#2D3137",
    border: "#3A3F47",
    text: "#E8EAED",
    textMuted: "#A7ADB8",
    link: "#8AB4F8",
    primary: "#8AB4F8",
    onPrimary: "#0E1A2E",
    accent: "#D2B67E",
    band: "#1A1C20",
    onBand: "#E8EAED",
    focus: "#D2B67E",
    danger: "#F2A49E",
    success: "#8FD0AA",
    quranText: "#EEF0F3",
    verseMarker: "#C9AD74",
  },
};

export const typography = {
  fontArabic: '"IBM Plex Sans Arabic", "Noto Sans Arabic", system-ui, sans-serif',
  fontLatin: '"Inter Variable", "Inter", system-ui, sans-serif',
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
 * Emits CSS custom properties. Light is the default look; dark applies when the person chooses
 * it ([data-theme=dark]).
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
    `:root{${scalar}${colorVars(themes.light)}color-scheme:light}`,
    `:root[data-theme=dark]{${colorVars(themes.dark)}color-scheme:dark}`,
  ].join("\n");
}
