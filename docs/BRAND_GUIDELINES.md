# Brand guidelines — كنوز المحراب · Kunuz Al Mihrab

|              |                                                                                                                                        |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| Arabic name  | كنوز المحراب                                                                                                                           |
| English name | Kunuz Al Mihrab                                                                                                                        |
| Domain       | <https://kunuzalmihrab.com>                                                                                                            |
| Tagline      | كنوز العلم والهداية بين يديك · Treasures of knowledge and guidance in your hands                                                       |
| Description  | منصة متكاملة للقرآن الكريم وعلومه والمعرفة الإسلامية والمكتبة والبحث العلمي. · A comprehensive Quranic and Islamic knowledge platform. |

## Mark

A mihrab standing on an open mushaf with a jewel inside it, and the name «كنوز المحراب» beside it (owner choice of 26 December 2026). The site draws it in `apps/website/src/components/Wordmark.astro`. The carved mark, white stone on emerald (with a thin emerald edge on white pages), is its main face: the header, the app icon and large pictures. The flat drawing is for the browser tab, notifications and one-colour uses.

| File (`apps/website/public/`)                                                   | Use                                          |
| ------------------------------------------------------------------------------- | -------------------------------------------- |
| `brand/mark.svg`                                                                | App icon, avatar, anywhere square            |
| `brand/logo-ar-light.svg`, `-dark.svg`                                          | Arabic lockup (mark on the right)            |
| `brand/logo-en-light.svg`, `-dark.svg`                                          | English lockup (mark on the left)            |
| `favicon.svg`, `favicon-32.png`                                                 | Browser tab (simplified mark, no inner arch) |
| `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | Home screen and web app manifest             |
| `brand/og-ar.png`, `brand/og-en.png`                                            | Social sharing (1200 × 630)                  |

`light` files go on light backgrounds, `dark` on dark ones. Text in the logo files is converted to outlines. `brand/mark-dark.svg` is the mark for dark grounds. `splash/` holds the opening pictures of the installed app on iPhone and iPad.

## Colour

| Token   | Hex                    | Role                                                                           |
| ------- | ---------------------- | ------------------------------------------------------------------------------ |
| Emerald | `#08665C`              | The main colour on white                                                       |
| Ground  | `#0D8374` to `#064C45` | The home page, the head and foot of every page, and the ground behind the logo |
| Night   | `#04332E`              | Dark ground of the logo and large pictures                                     |
| Gold    | `#F7AC1F`              | The jewel and small touches                                                    |
| White   | `#FFFFFF`              | Page background (light)                                                        |

Text colours are separate semantic tokens checked for WCAG AA contrast (`packages/design-system`).

## Type

- Arabic: IBM Plex Sans Arabic (Noto Sans Arabic as fallback).
- Latin: Inter.
- Quran text: a Quranic typeface (Amiri Quran), never the interface font.

All fonts are self-hosted. No third-party font requests.
