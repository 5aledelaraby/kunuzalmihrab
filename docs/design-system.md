# Design system

Source of truth: `packages/design-system/src/tokens.ts` → CSS variables via `tokensToCss()` (injected by the base layout). Contrast of every text/background pair in both themes is tested against WCAG AA (`packages/design-system/test`).

## Brand

| Token        | Value     | Use                                                                       |
| ------------ | --------- | ------------------------------------------------------------------------- |
| Deep Emerald | `#123F35` | header band, logo field                                                   |
| Jade         | `#16866C` | brand accent (UI uses `primary #0F6E58` / dark `#4CC3A1` for AA contrast) |
| Warm Gold    | `#D3B77A` | logo arch, tagline on emerald, verse markers in dark theme                |
| Ivory        | `#F6F2E9` | page background (light)                                                   |

**Logo:** geometric mihrab arch containing the letter م (`apps/website/src/components/Logo.astro`, `public/favicon.svg`). Decorative patterns are deliberately not used.

## Typography

| Role       | Family                                                        | Notes                                                                 |
| ---------- | ------------------------------------------------------------- | --------------------------------------------------------------------- |
| Arabic UI  | IBM Plex Sans Arabic (400/600/700), fallback Noto Sans Arabic | self-hosted via Fontsource                                            |
| Latin UI   | Inter (variable)                                              | self-hosted                                                           |
| Quran text | Amiri Quran (OFL)                                             | a Quranic typeface is required for Uthmani orthography — see ADR-0004 |

Scale: xs 0.8125 · sm 0.9375 · md 1.0625 · lg 1.25 · xl 1.5 · 2xl 2 · 3xl 2.75 rem. Quran line-height 2.35; readers scale Quran text 0.8×–1.8×.

## Themes

Light (ivory) and dark (deep green-black). Follows the OS preference unless the person chooses; choice stored on the device.

## Layout and components

- Logical CSS properties throughout (`inline-start`, `block-end`) so one stylesheet serves RTL and LTR.
- Content width 72rem, reading width 48rem, touch targets ≥ 44px.
- Components: header band with nav, breadcrumbs, buttons (default / primary / icon / pressed), inputs, cards, badges (status), tables, toolbar, pager, notices, verse block (text, number, markers, tools), player bar with queue panel, toast.
- Media controls keep their LTR orientation in Arabic (platform convention).
- Focus: 3px visible outline in the focus colour; skip link; reduced-motion respected.

## Next

Formal component library (`packages/ui`) when the admin app starts, so both apps share components; Storybook-style visual tests.
