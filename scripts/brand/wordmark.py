"""Shape an Arabic string with HarfBuzz and emit SVG path data (text converted to outlines)."""
import sys, io
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

def shape(font_path, text, size=100):
    tt = TTFont(font_path)
    buf = io.BytesIO(); tt.flavor = None; tt.save(buf); data = buf.getvalue()
    face = hb.Face(data); font = hb.Font(face)
    upem = face.upem
    b = hb.Buffer(); b.add_str(text); b.guess_segment_properties()
    hb.shape(font, b, {})
    gs = tt.getGlyphSet(); order = tt.getGlyphOrder()
    scale = size / upem
    x = 0; paths = []
    for info, pos in zip(b.glyph_infos, b.glyph_positions):
        name = order[info.codepoint]
        pen = SVGPathPen(gs)
        tp = TransformPen(pen, (scale, 0, 0, -scale, (x + pos.x_offset) * scale, -pos.y_offset * scale))
        gs[name].draw(tp)
        d = pen.getCommands()
        if d: paths.append(d)
        x += pos.x_advance
    width = x * scale
    asc = tt["hhea"].ascent * scale; desc = -tt["hhea"].descent * scale
    return " ".join(paths), width, asc, desc

if __name__ == "__main__":
    d, w, a, de = shape(sys.argv[1], sys.argv[2], 100)
    print(w, a, de)
