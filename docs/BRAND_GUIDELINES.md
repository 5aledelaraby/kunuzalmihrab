# Brand guidelines — كنوز المحراب · Kunuz Al Mihrab

|              |                                                                                                                                        |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| Arabic name  | كنوز المحراب                                                                                                                           |
| English name | Kunuz Al Mihrab                                                                                                                        |
| Domain       | <https://kunuzalmihrab.com>                                                                                                            |
| Tagline      | كنوز العلم والهداية بين يديك · Treasures of knowledge and guidance in your hands                                                       |
| Description  | منصة متكاملة للقرآن الكريم وعلومه والمعرفة الإسلامية والمكتبة والبحث العلمي. · A comprehensive Quranic and Islamic knowledge platform. |

## Mark

A mihrab arch in gold framing a faceted gem: the arch for the place of prayer and guidance, the gem for the treasures of knowledge. It is built from simple geometry only, with no stock ornaments and no lettering, so it reads the same at every size and in every language.

| File (`apps/website/public/`)                                                   | Use                                          |
| ------------------------------------------------------------------------------- | -------------------------------------------- |
| `brand/mark.svg`                                                                | App icon, avatar, anywhere square            |
| `brand/logo-primary-light.svg`, `-dark.svg`                                     | Stacked: mark, Arabic name, English name     |
| `brand/logo-ar-light.svg`, `-dark.svg`                                          | Arabic lockup (mark on the right)            |
| `brand/logo-en-light.svg`, `-dark.svg`                                          | English lockup (mark on the left)            |
| `favicon.svg`, `favicon-32.png`                                                 | Browser tab (simplified mark, no inner arch) |
| `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | Home screen and web app manifest             |
| `brand/og-ar.png`, `brand/og-en.png`                                            | Social sharing (1200 × 630)                  |

`light` files go on light backgrounds, `dark` on dark ones. Text in the logo files is converted to outlines. The logo is the wordmark «كنوز المحراب» in Reem Kufi Bold (SIL Open Font License) with a small emerald spark, gold on dark (redesign 2026-12-10). To change the logo, icons or share images, run `scripts/brand/build_brand.py` and copy its outputs into `apps/website/public`; the site header uses `apps/website/src/components/Wordmark.astro`, built from the same outlines.

## Colour

| Token        | Hex       | Role                                        |
| ------------ | --------- | ------------------------------------------- |
| Deep Emerald | `#123F35` | Header band, icon ground, theme colour      |
| Jade         | `#16866C` | Secondary lines, accents                    |
| Warm Gold    | `#D3B77A` | The arch and gem; accent on dark            |
| Ivory        | `#F6F2E9` | Page background (light) and text on emerald |

Text colours are separate semantic tokens checked for WCAG AA contrast (`packages/design-system`).

## Type

- Arabic: IBM Plex Sans Arabic (Noto Sans Arabic as fallback).
- Latin: Inter.
- Quran text: a Quranic typeface (Amiri Quran), never the interface font.

All fonts are self-hosted. No third-party font requests.
