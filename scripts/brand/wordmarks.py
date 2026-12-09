"""
Build the Kunuz Al Mihrab logo files (SVG, text converted to outlines) from the brand mark.

Run from the repository root:  python3 scripts/brand/wordmarks.py
Needs: pip install uharfbuzz fonttools brotli  (fonts come from node_modules/@fontsource).
Output goes to apps/website/public/brand/. The PNG icons and social images are rendered by
scripts/brand/render-png.mjs from these files.
"""
import glob
import os

import uharfbuzz as hb
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

ROOT = os.getcwd()
OUT = os.path.join(ROOT, "apps/website/public/brand")
EMERALD, JADE, GOLD, IVORY = "#123F35", "#16866C", "#D3B77A", "#F6F2E9"


def font_file(pattern):
    hits = glob.glob(os.path.join(ROOT, "node_modules/.pnpm", pattern))
    if not hits:
        raise SystemExit(f"font not found: {pattern} (run pnpm install)")
    return hits[0]


ARABIC = font_file("@fontsource+ibm-plex-sans-arabic@*/node_modules/@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-700-normal.woff2")
LATIN = font_file("@fontsource-variable+inter@*/node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2")


def outline(path, text, size, direction, wght=None):
    """Shape text and return (svg path data at font size `size`, advance width, ascent)."""
    tt = TTFont(path)
    tt.flavor = None
    import io
    buf = io.BytesIO()
    tt.save(buf)
    blob = hb.Blob(buf.getvalue())
    face = hb.Face(blob)
    font = hb.Font(face)
    location = {"wght": wght} if wght else None
    if location:
        font.set_variations(location)
    hb_buf = hb.Buffer()
    hb_buf.add_str(text)
    hb_buf.direction = direction
    hb_buf.guess_segment_properties()
    hb.shape(font, hb_buf, {"kern": True, "liga": True})
    upem = tt["head"].unitsPerEm
    scale = size / upem
    glyphset = tt.getGlyphSet(location=location) if location else tt.getGlyphSet()
    order = tt.getGlyphOrder()
    pen = SVGPathPen(glyphset)
    x = 0
    for info, pos in zip(hb_buf.glyph_infos, hb_buf.glyph_positions):
        name = order[info.codepoint]
        t = TransformPen(pen, (scale, 0, 0, -scale, (x + pos.x_offset) * scale, -pos.y_offset * scale))
        glyphset[name].draw(t)
        x += pos.x_advance
    return pen.getCommands(), x * scale


MARK = f"""<rect width="64" height="64" rx="14" fill="{EMERALD}"/>
<path d="M14 55V30.5C14 19 21.5 11 32 6 42.5 11 50 19 50 30.5V55" fill="none" stroke="{GOLD}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/>
<path d="M20.5 55V32C20.5 24.5 25 18.6 32 14.6 39 18.6 43.5 24.5 43.5 32v23" fill="none" stroke="{JADE}" stroke-width="1.6" stroke-linejoin="round"/>
<path d="M32 26 39.5 35 32 46.5 24.5 35Z" fill="{GOLD}"/>
<path d="M32 26 39.5 35H24.5Z" fill="{IVORY}" opacity=".85"/>
<path d="M32 35V46.5" stroke="{EMERALD}" stroke-width="1" opacity=".35"/>
<path d="M11 55H53" stroke="{GOLD}" stroke-width="3.2" stroke-linecap="round"/>"""

# Small sizes: one thick arch and the gem, nothing finer than 2px at 16x16.
FAVICON = f"""<rect width="64" height="64" rx="14" fill="{EMERALD}"/>
<path d="M13 56V30C13 18.5 21 10.5 32 5 43 10.5 51 18.5 51 30v26" fill="none" stroke="{GOLD}" stroke-width="5.5" stroke-linejoin="round"/>
<path d="M32 24 41 35 32 48 23 35Z" fill="{GOLD}"/>
<path d="M32 24 41 35H23Z" fill="{IVORY}"/>"""


def svg(w, h, body, title):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h:.0f}" width="{w:.0f}" height="{h:.0f}" role="img" aria-label="{title}">'
            f"<title>{title}</title>{body}</svg>\n")


def write(name, content):
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as f:
        f.write(content)


def main():
    os.makedirs(OUT, exist_ok=True)
    write("mark.svg", svg(64, 64, MARK, "كنوز المحراب — Kunuz Al Mihrab"))
    write("favicon.svg", svg(64, 64, FAVICON, "كنوز المحراب"))

    ar_d, ar_w = outline(ARABIC, "كنوز المحراب", 40, "rtl")
    en_d, en_w = outline(LATIN, "Kunuz Al Mihrab", 30, "ltr", wght=600)
    gap = 18
    for variant, ink, sub in (("light", EMERALD, JADE), ("dark", IVORY, GOLD)):
        # Arabic: mark on the right (reading starts there), name to its left.
        w = ar_w + gap + 64
        body = f'<g transform="translate(0 46)"><path fill="{ink}" d="{ar_d}"/></g><g transform="translate({ar_w + gap:.1f} 0)">{MARK}</g>'
        write(f"logo-ar-{variant}.svg", svg(w, 64, body, "كنوز المحراب"))
        # English: mark on the left.
        w = 64 + gap + en_w
        body = f'{MARK}<g transform="translate({64 + gap} 42)"><path fill="{ink}" d="{en_d}"/></g>'
        write(f"logo-en-{variant}.svg", svg(w, 64, body, "Kunuz Al Mihrab"))
        # Primary: mark above, Arabic name, English name under it.
        en2_d, en2_w = outline(LATIN, "KUNUZ AL MIHRAB", 15, "ltr", wght=600)
        w = max(ar_w, en2_w, 96) + 16
        body = (f'<g transform="translate({(w - 96) / 2:.1f} 0) scale(1.5)">{MARK}</g>'
                f'<g transform="translate({(w - ar_w) / 2:.1f} 146)"><path fill="{ink}" d="{ar_d}"/></g>'
                f'<g transform="translate({(w - en2_w) / 2:.1f} 178)"><path fill="{sub}" d="{en2_d}"/></g>')
        write(f"logo-primary-{variant}.svg", svg(w, 190, body, "كنوز المحراب — Kunuz Al Mihrab"))
    print("wrote", sorted(os.listdir(OUT)))


if __name__ == "__main__":
    main()
