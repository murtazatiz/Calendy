"""Outline the logo's word in Newsreader, so the lockup looks the same everywhere (D-095).

Only needed if the name changes (D-027). It writes scripts/logo-wordmark.json, which
`pnpm logo:assets` uses for the lockup files in docs/brand.

    pip install fonttools brotli uharfbuzz
    python3 scripts/outline-wordmark.py Calendy > scripts/logo-wordmark.json

The word is set like the web app's wordmark: Newsreader at optical size 28, weight 500,
tracking -0.045em, with the font's kerning. Units: 1 em = 1000, baseline at y = 0.
"""
import io
import json
import sys
from pathlib import Path

import uharfbuzz as hb
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

OPSZ, WGHT, TRACKING = 28, 500, -0.045
FONT = Path(__file__).resolve().parent.parent / "node_modules/@fontsource-variable/newsreader/files/newsreader-latin-opsz-normal.woff2"

text = sys.argv[1] if len(sys.argv) > 1 else "Calendy"
static = instancer.instantiateVariableFont(TTFont(FONT), {"opsz": OPSZ, "wght": WGHT})
static.flavor = None
buf = io.BytesIO()
static.save(buf)

scale = 1000 / static["head"].unitsPerEm
font = hb.Font(hb.Face(hb.Blob(buf.getvalue())))
shaped = hb.Buffer()
shaped.add_str(text)
shaped.guess_segment_properties()
hb.shape(font, shaped, {"kern": True, "liga": True})

glyphs = static.getGlyphSet()
order = static.getGlyphOrder()
path, bounds = SVGPathPen(glyphs), BoundsPen(glyphs)
x = 0.0
for i, (info, pos) in enumerate(zip(shaped.glyph_infos, shaped.glyph_positions)):
    # Font units to 1000 per em, with y flipped so up is negative, as in SVG.
    move = (scale, 0, 0, -scale, x + pos.x_offset * scale, -pos.y_offset * scale)
    glyphs[order[info.codepoint]].draw(TransformPen(path, move))
    glyphs[order[info.codepoint]].draw(TransformPen(bounds, move))
    x += pos.x_advance * scale + (TRACKING * 1000 if i < len(shaped.glyph_infos) - 1 else 0)

print(json.dumps({
    "about": f'"{text}" in Newsreader (optical size {OPSZ}, weight {WGHT}, tracking {TRACKING}em), outlined by scripts/outline-wordmark.py. Units: 1 em = 1000, baseline at y = 0.',
    "d": path.getCommands(),
    "bounds": [round(v, 2) for v in bounds.bounds],
}))
