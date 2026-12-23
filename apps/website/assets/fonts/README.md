# Fonts used to draw the per-surah Open Graph images

Both are used only at build time by `scripts/og-surahs.ts`, to draw 1200×630 share cards. They are
not served to visitors.

- `NotoSansArabic-SemiBold.ttf` — Noto Sans Arabic, Google, SIL Open Font License 1.1.
  https://fonts.google.com/noto/specimen/Noto+Sans+Arabic
- `LiberationSans-Regular.ttf` — Liberation Sans, SIL Open Font License 1.1.
  https://github.com/liberationfonts/liberation-fonts

Noto Sans Arabic has no Latin glyphs, which is why a Latin face is here as well: the domain line
(`kunuzalmihrab.com`) rendered as empty boxes without it.
