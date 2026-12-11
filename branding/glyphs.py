"""
glyphs.py - turns letters from a font file into SVG outlines (paths).

What it is: a helper used by the logo scripts in this folder.
Why: a logo must not depend on a font being installed. Live <text> looks
different (or breaks) on every machine, so the letters are copied out of the
font as plain shapes. fontTools (pip package "fonttools") reads the font.
"""

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

_cache = {}


def load(path, variation=None):
    """Open a font once. variation picks a style of a variable font, e.g. {"wght": 900}."""
    key = (str(path), tuple(sorted((variation or {}).items())))
    if key not in _cache:
        font = TTFont(path)
        if variation:
            from fontTools.varLib.instancer import instantiateVariableFont

            font = instantiateVariableFont(font, variation)
        _cache[key] = font
    return _cache[key]


def cap_height(font):
    """Height of a capital letter in font units (measured from the H)."""
    return bounds(font, "H")[3]


def bounds(font, char):
    glyph_set = font.getGlyphSet()
    name = font.getBestCmap()[ord(char)]
    pen = BoundsPen(glyph_set)
    glyph_set[name].draw(pen)
    return pen.bounds  # (xMin, yMin, xMax, yMax) in font units


def advance(font, char):
    name = font.getBestCmap()[ord(char)]
    return font["hmtx"][name][0]


def path(font, char, scale, x, baseline):
    """SVG path data for one letter: its origin at x, sitting on the baseline.
    Fonts measure upwards and SVG downwards, so the y axis is flipped."""
    glyph_set = font.getGlyphSet()
    name = font.getBestCmap()[ord(char)]
    pen = SVGPathPen(glyph_set, ntos=lambda v: f"{v:.2f}".rstrip("0").rstrip("."))
    glyph_set[name].draw(TransformPen(pen, (scale, 0, 0, -scale, x, baseline)))
    return pen.getCommands()


def centred(font, char, scale, cx, baseline):
    """A letter centred horizontally (by its ink, not its spacing) on cx."""
    x0, _, x1, _ = bounds(font, char)
    return path(font, char, scale, cx - (x0 + x1) / 2 * scale, baseline)


def word(font, text, scale, x, baseline, colours):
    """A whole word as one path per letter, using the font's own spacing.
    colours: one fill colour per letter. Returns (svg, width in px)."""
    out, pen_x = "", x
    for ch, colour in zip(text, colours):
        out += f'<path d="{path(font, ch, scale, pen_x, baseline)}" fill="{colour}"/>\n'
        pen_x += advance(font, ch) * scale
    return out, pen_x - x
