# Design system

Source of truth: `packages/design-system/src/tokens.ts` → CSS variables via `tokensToCss()` (injected by the base layout). Contrast of every text/background pair in both themes is tested against WCAG AA (`packages/design-system/test`).

## Brand

| Token   | Value                  | Use                                                                                                                                      |
| ------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Emerald | `#08665C`              | the one main colour: buttons, the player, the current place (dark: `#6FD3C3`); links `#075C54`                                           |
| Ground  | `#0D8374` to `#064C45` | the whole home page, and the head and the foot of every other page; white words are readable on all of it (dark: `#0A6256` to `#032B27`) |
| Night   | `#04332E`              | the dark ground behind the logo                                                                                                          |
| Gold    | `#F7AC1F`              | small touches only, never text on white (gold text: `#9A5F00`, `#F0B94A`)                                                                |
| Mint    | `#6FD3C3`              | the emerald on dark grounds                                                                                                              |

Everything else is grey. Owner choice of 26 December 2026.

**Logo:** a mihrab standing on an open mushaf with a jewel inside it (`apps/website/src/components/Wordmark.astro`).

## Typography

| Role       | Family                                                        | Notes                                                                 |
| ---------- | ------------------------------------------------------------- | --------------------------------------------------------------------- |
| Arabic UI  | IBM Plex Sans Arabic (400/600/700), fallback Noto Sans Arabic | self-hosted via Fontsource                                            |
| Latin UI   | Inter (variable)                                              | self-hosted                                                           |
| Quran text | Amiri Quran (OFL)                                             | a Quranic typeface is required for Uthmani orthography — see ADR-0004 |

Scale: xs 0.8125 · sm 0.9375 · md 1.0625 · lg 1.25 · xl 1.5 · 2xl 2 · 3xl 2.75 rem. Quran line-height 2.35; readers scale Quran text 0.8×–1.8×.

## Themes

Light (white, the default on every page), dark, and "auto", which is light with warm cream reading colours on Quran and book pages. The choice is stored on the device.

## Layout and components

- Logical CSS properties throughout (`inline-start`, `block-end`) so one stylesheet serves RTL and LTR.
- Content width 72rem, reading width 48rem, touch targets ≥ 44px.
- Every page but the home page and a book being read opens with `components/PageHead.astro`: its path, title and opening words in white on the emerald ground, with the section's picture in white stone (`public/icons/w`). The look of the head, the reading bar, the foot and the cards is in `styles/brand.css`.
- Components: header band with nav, breadcrumbs, buttons (default / primary / icon / pressed), inputs, cards, badges (status), tables, toolbar, pager, notices, verse block (text, number, markers, tools), player bar with queue panel, toast.
- Media controls keep their LTR orientation in Arabic (platform convention).
- Focus: 3px visible outline in the focus colour; skip link; reduced-motion respected.

## Next

Formal component library (`packages/ui`) when the admin app starts, so both apps share components; Storybook-style visual tests.
