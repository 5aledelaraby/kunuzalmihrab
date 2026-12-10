"""Kunuz Al Mihrab brand, version 2 (owner choice 2026-12-11: concept 3, beige identity).

The mark: an eight-point star (rub' al-hizb, two interlaced squares drawn as a double line) in gold,
with an open mushaf in a deep ink circle at its centre. The name «كنوز المحراب» is set in Amiri Bold
(SIL Open Font License) and converted to outlines, so the logo looks the same on every device.

Usage: python3 scripts/brand/build_brand_v2.py <fonts-dir> <out-dir>
  fonts-dir holds amiri/ and ibm-plex-sans-arabic/ from @fontsource (npm pack).
Needs: uharfbuzz, fonttools, brotli, cairosvg. Copy the outputs into apps/website/public.
"""
import math, os, sys, json
sys.path.insert(0, os.path.dirname(__file__))
from wordmark import shape
import cairosvg

FONTS, OUT = (sys.argv[1], sys.argv[2]) if len(sys.argv) > 2 else ("fonts", "out")
AMIRI = f"{FONTS}/amiri/files/amiri-arabic-700-normal.woff2"
AMIRI_LAT = f"{FONTS}/amiri/files/amiri-latin-700-normal.woff2"
PLEX = f"{FONTS}/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-500-normal.woff2"
PLEX_LAT = f"{FONTS}/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-latin-500-normal.woff2"

INK = "#2B2219"      # deep ink brown
PAPER = "#FAF4E8"    # beige paper
NIGHT = "#1C1814"    # dark background
GOLD_D = "#9C7428"
GOLD = ('<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">'
        '<stop offset="0" stop-color="#D9B866"/><stop offset=".5" stop-color="#B88F3E"/>'
        '<stop offset="1" stop-color="#8E6824"/></linearGradient>')

def star(cx, cy, R, rot=0.0):
    """Eight-point star (two squares 45° apart): outer points at R, inner corners at 0.7654R."""
    pts = []
    for k in range(16):
        r = R if k % 2 == 0 else R * 0.76537
        a = math.radians(rot - 90 + k * 22.5)
        pts.append(f"{cx + r * math.cos(a):.2f} {cy + r * math.sin(a):.2f}")
    return "M" + " L".join(pts) + "Z"

def book(cx, cy, s, fill):
    """An open mushaf: two curved pages meeting at the spine, s = half width."""
    h = s * 0.62
    L = (f"M{cx-s*0.06:.2f} {cy+h*0.55:.2f}"
         f"C{cx-s*0.35:.2f} {cy+h*0.30:.2f} {cx-s*0.70:.2f} {cy+h*0.32:.2f} {cx-s:.2f} {cy+h*0.50:.2f}"
         f"L{cx-s:.2f} {cy-h*0.62:.2f}"
         f"C{cx-s*0.70:.2f} {cy-h*0.82:.2f} {cx-s*0.35:.2f} {cy-h*0.80:.2f} {cx-s*0.06:.2f} {cy-h*0.52:.2f}Z")
    R = (f"M{cx+s*0.06:.2f} {cy+h*0.55:.2f}"
         f"C{cx+s*0.35:.2f} {cy+h*0.30:.2f} {cx+s*0.70:.2f} {cy+h*0.32:.2f} {cx+s:.2f} {cy+h*0.50:.2f}"
         f"L{cx+s:.2f} {cy-h*0.62:.2f}"
         f"C{cx+s*0.70:.2f} {cy-h*0.82:.2f} {cx+s*0.35:.2f} {cy-h*0.80:.2f} {cx+s*0.06:.2f} {cy-h*0.52:.2f}Z")
    return f'<path d="{L} {R}" fill="{fill}"/>'

def mark(cx=50, cy=50, size=100, star_fill="url(#gold)", circle=INK, page=PAPER, simple=False):
    """The mark drawn in a 100-unit box, scaled to `size`."""
    k = size / 100
    g = f'<g transform="translate({cx - 50*k:.2f},{cy - 50*k:.2f}) scale({k:.4f})">'
    outer, inner = star(50, 50, 47), star(50, 50, 40.5)
    if simple:  # small sizes: one bold star line
        g += f'<path d="{star(50, 50, 45)}" fill="none" stroke="{star_fill}" stroke-width="7" stroke-linejoin="round"/>'
        g += f'<circle cx="50" cy="50" r="22" fill="{circle}"/>' + book(50, 51, 14, page)
    else:
        g += f'<path d="{outer}" fill="none" stroke="{star_fill}" stroke-width="3.6" stroke-linejoin="round"/>'
        g += f'<path d="{inner}" fill="none" stroke="{star_fill}" stroke-width="1.6" stroke-linejoin="round"/>'
        g += f'<circle cx="50" cy="50" r="24" fill="{star_fill}"/>'
        g += f'<circle cx="50" cy="50" r="21.5" fill="{circle}"/>' + book(50, 51.5, 15, page)
    return g + "</g>"

def svg(w, h, body, bg=None, rx=0):
    s = f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}"><defs>{GOLD}</defs>'
    if bg: s += f'<rect width="{w}" height="{h}" rx="{rx}" fill="{bg}"/>'
    return s + body + "</svg>"

def text(font, t, size, x, base, fill, anchor="start", width_out=None):
    d, w, a, de = shape(font, t, 100)
    k = size / 100
    tx = x - (w * k if anchor == "end" else w * k / 2 if anchor == "middle" else 0)
    return f'<g transform="translate({tx:.2f},{base:.2f}) scale({k:.4f})"><path d="{d}" fill="{fill}"/></g>', w * k

os.makedirs(OUT, exist_ok=True)
w_ar = shape(AMIRI, "كنوز المحراب", 100)[1]

def lockup_ar(fg, star_fill, circle, page, bg=None):
    # [name][gap][mark] — Arabic reads from the right, so the mark sits at the right.
    H, M, gap, fs = 120, 104, 22, 78
    tw = w_ar * fs / 100
    W = int(tw + gap + M + 16)
    t, _ = text(AMIRI, "كنوز المحراب", fs, 8, 82, fg)
    m = mark(W - 8 - M/2, H/2, M, star_fill, circle, page)
    return svg(W, H, t + m, bg)

def lockup_en(fg, star_fill, circle, page, bg=None):
    H, M, gap, fs = 120, 104, 22, 64
    w = shape(AMIRI_LAT, "Kunuz Al Mihrab", 100)[1] * fs / 100
    W = int(M + gap + w + 16)
    m = mark(8 + M/2, H/2, M, star_fill, circle, page)
    t, _ = text(AMIRI_LAT, "Kunuz Al Mihrab", fs, 8 + M + gap, 80, fg)
    return svg(W, H, m + t, bg)

files = {
  "logo-ar-light.svg": lockup_ar(INK, "url(#gold)", INK, PAPER),
  "logo-ar-dark.svg": lockup_ar(PAPER, "url(#gold)", PAPER, INK),
  "logo-en-light.svg": lockup_en(INK, "url(#gold)", INK, PAPER),
  "logo-en-dark.svg": lockup_en(PAPER, "url(#gold)", PAPER, INK),
  "mark.svg": svg(100, 100, mark()),
  "favicon.svg": svg(64, 64, mark(32, 32, 64, simple=True)),
}
for n, s in files.items():
    open(f"{OUT}/{n}", "w").write(s)
# Header wordmark path (inline in the site): the name alone, filled by CSS.
d, w, a, de = shape(AMIRI, "كنوز المحراب", 100)
json.dump({"d": d, "w": w, "a": a, "de": de}, open(f"{OUT}/wordmark-amiri.json", "w"))

def icon(size, maskable=False):
    S = 512
    body = (f'<radialGradient id="glow" cx=".5" cy=".35" r=".75"><stop offset="0" stop-color="#3A2E22"/>'
            f'<stop offset="1" stop-color="{NIGHT}"/></radialGradient>')
    m = mark(256, 256, 300 if maskable else 370, "url(#gold)", PAPER, INK)
    s = f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 {S} {S}"><defs>{GOLD}{body}</defs>'
    s += f'<rect width="{S}" height="{S}" rx="{0 if maskable else 112}" fill="url(#glow)"/>' + m + "</svg>"
    return s
for n, sz, m in (("icon-512", 512, False), ("icon-192", 192, False), ("apple-touch-icon", 180, False),
                 ("icon-maskable-512", 512, True)):
    cairosvg.svg2png(bytestring=icon(sz, m).encode(), write_to=f"{OUT}/{n}.png", output_width=sz, output_height=sz)
cairosvg.svg2png(bytestring=files["favicon.svg"].encode(), write_to=f"{OUT}/favicon-32.png", output_width=32, output_height=32)

# Share images (1200×630) on beige paper with a faint star pattern.
def og(lang):
    W, H = 1200, 630
    pat = "".join(f'<path d="{star(x, y, 38)}" fill="none" stroke="#E8DCC4" stroke-width="1.5"/>'
                  for x in range(-40, W + 80, 120) for y in range(-40, H + 80, 120))
    body = f'<rect width="{W}" height="{H}" fill="{PAPER}"/>' + pat
    body += f'<rect x="40" y="40" width="{W-80}" height="{H-80}" rx="36" fill="{PAPER}" stroke="#E2D2B2" stroke-width="2"/>'
    body += mark(W/2, 210, 220)
    if lang == "ar":
        t, _ = text(AMIRI, "كنوز المحراب", 104, W/2, 420, INK, "middle")
        s, _ = text(PLEX, "اسمع، اقرأ، افهم، احفظ", 40, W/2, 500, "#6B5D4B", "middle")
    else:
        t, _ = text(AMIRI_LAT, "Kunuz Al Mihrab", 92, W/2, 420, INK, "middle")
        s, _ = text(PLEX_LAT, "Listen · Read · Understand · Memorize", 38, W/2, 500, "#6B5D4B", "middle")
    return svg(W, H, body + t + s)
for lang in ("ar", "en"):
    cairosvg.svg2png(bytestring=og(lang).encode(), write_to=f"{OUT}/og-{lang}.png", output_width=1200, output_height=630)
print("done", OUT)
