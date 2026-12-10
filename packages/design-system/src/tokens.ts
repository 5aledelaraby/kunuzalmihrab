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
  /** The default look (owner choice 2026-12-11): warm beige paper, easy on the eyes for long reading,
   *  with deep ink text and the gold of the logo for accents. */
  light: {
    bg: "#FAF5EC",
    surface: "#F3EBDD",
    surfaceAlt: "#EBE0CC",
    border: "#E0D2B8",
    text: "#2B2219",
    textMuted: "#66573F",
    link: "#7A5214",
    primary: "#3A2C1E",
    onPrimary: "#FBF6EC",
    accent: "#80601B",
    band: "#F3EBDD",
    onBand: "#2B2219",
    focus: "#9C7428",
    danger: "#A3291F",
    success: "#2D6A3A",
    quranText: "#1F1811",
    verseMarker: "#9C7428",
  },
  /** Night mode (the moon button): warm dark brown, cream text and soft gold. */
  dark: {
    bg: "#1C1814",
    surface: "#25201A",
    surfaceAlt: "#2E2820",
    border: "#3D352B",
    text: "#EFE7DA",
    textMuted: "#B5A892",
    link: "#E0BE78",
    primary: "#E0BE78",
    onPrimary: "#2B2219",
    accent: "#D9B866",
    band: "#1C1814",
    onBand: "#EFE7DA",
    focus: "#D9B866",
    danger: "#F0A39A",
    success: "#9ED3A8",
    quranText: "#F3ECDF",
    verseMarker: "#D0AE68",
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
