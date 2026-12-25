"""Every colour of the icon set and the home page's picture, in one place.

The four brand colours come from the design system, so a new identity there reaches the pictures by itself. Each shade
below was tuned beside the first brand (FIRST) and keeps its distance from its brand colour when that one changes.
To try colours before they reach the design system, put them in TRY, for example {"jade": "#7a3b2e"}."""
import math
import re
from pathlib import Path

TRY = {}

_TOKENS = (Path(__file__).resolve().parents[2] / "packages/design-system/src/tokens.ts").read_text("utf-8")
BRAND = dict(re.findall(r'(\w+): "(#[0-9A-Fa-f]{6})"', _TOKENS[_TOKENS.index("export const brand") : _TOKENS.index("export interface")]))
BRAND.update(TRY)

FIRST = dict(emerald="#123F35", jade="#16866C", gold="#D3B77A", ivory="#F6F2E9")  # dark, main, metal, light

SHADES = {
    # the icons
    "emerald_worn": ("emerald", "#1b5e50"),
    "jade_deep": ("jade", "#0b5948"),
    "ivory_worn": ("ivory", "#e6dac0"),
    "metal": ("gold", "#ecc987"),
    "page": ("ivory", "#fff6e2"),
    "pages_x": ("ivory", "#f7e8c6"),
    "pages_z": ("ivory", "#f3dfb4"),
    "stone_dark": ("jade", "#084537"),
    "stone_light": ("jade", "#1b9277"),
    "silk": ("jade", "#0f6a55"),
    # the home page's picture
    "wall_dark": ("emerald", "#0e3d34"),
    "wall_light": ("emerald", "#114338"),
    "niche_dark": ("ivory", "#e2d3b4"),
    "niche_light": ("ivory", "#f0e4cb"),
    "band_dark": ("jade", "#0f5a4a"),
    "band_light": ("jade", "#12735d"),
    "floor": ("emerald", "#0c2c25"),
    "hero_metal": ("gold", "#e2bd74"),
    "hero_page": ("ivory", "#fff0cf"),
    "hero_pages": ("ivory", "#f6e3b8"),
    "hero_ink": ("gold", "#4a3a22"),
    "hero_cover_dark": ("emerald", "#0b3b30"),
    "hero_cover_light": ("emerald", "#125b49"),
    # these follow no brand colour: change them here if they don't suit a new one
    "lamp": (None, "#ffc46b"),
    "wood_dark": (None, "#3F2D0C"),
    "wood_light": (None, "#94672f"),
    "hero_wood_dark": (None, "#3a2012"),
    "hero_wood_light": (None, "#6b4023"),
}


def _oklch(h):
    r, g, b = (c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in (int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)))
    l = (0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b) ** (1 / 3)
    m = (0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b) ** (1 / 3)
    s = (0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b) ** (1 / 3)
    a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
    b = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
    return 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, math.hypot(a, b), math.atan2(b, a)


def _hex(L, C, H):
    """Back to sRGB; a colour the screen can't show loses strength, not its lightness or hue."""
    L = min(max(L, 0), 1)
    while True:
        a, b = C * math.cos(H), C * math.sin(H)
        l, m, s = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, (L - 0.0894841775 * a - 1.291485548 * b) ** 3
        rgb = (4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)
        if C < 0.001 or all(-0.001 <= c <= 1.001 for c in rgb):
            break
        C *= 0.97
    rgb = (min(max(c, 0), 1) for c in rgb)
    return "#" + "".join(f"{round(255 * (12.92 * c if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055)):02x}" for c in rgb)


def _follow(family, shade):
    if family is None or BRAND[family].lower() == FIRST[family].lower():
        return shade
    (l0, c0, h0), (l1, c1, h1), (l, c, h) = _oklch(FIRST[family]), _oklch(BRAND[family]), _oklch(shade)
    return _hex(l + l1 - l0, c * c1 / c0, h + h1 - h0)


COLOR = {**BRAND, **{name: _follow(*shade) for name, shade in SHADES.items()}}
