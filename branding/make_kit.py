"""
make_kit.py - builds the final Weld logo files (the "logo kit").

What it is: the one script that draws every finished logo file in branding/kit/logo/.
The logo is concept A5 "Seam, green letters": two letter tiles, the start letter W
and the end letter d in emerald (like the site's title), welded together by a bead
of overlapping rings. The letters are Fraunces Black (soft), copied out of
branding/fonts/Fraunces-VF.ttf as shapes, so no font is needed to show the logo.

Why it's built this way:
- Every file comes from the same geometry, so all versions match exactly.
- Shapes are drawn in painting order (shadow, tile, letters, rings), then
  flattened with skia-pathops into one clean shape per colour, with real holes.
  That makes the one-colour versions honest: what was paper becomes a true
  cut-out, so they work on any background.
- No strokes, no masks, no live text: the files behave the same in a browser,
  Figma, a print shop or a vinyl cutter.

Needs: pip install fonttools skia-pathops
Run from anywhere:  python branding/make_kit.py
"""

from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from pathops import Path as Shape
from pathops import PathOp, op

import glyphs

HERE = Path(__file__).parent
OUT = HERE / "kit" / "logo"
OUT.mkdir(parents=True, exist_ok=True)
FONT = glyphs.load(HERE / "fonts" / "Fraunces-VF.ttf", {"wght": 900, "opsz": 144, "SOFT": 100, "WONK": 0})

# ---------------------------------------------------------------- colours
# Each shape has a role (ink, paper or accent). A scheme says how each role is
# painted; None means "cut it out" (a hole), used by the one-colour versions.
SCHEMES = {
    "colour": {"ink": "#1f1c1a", "paper": "#fffdf8", "accent": "#10b981"},  # light mode
    "dark": {"ink": "#efe9df", "paper": "#2a2824", "accent": "#10b981"},  # dark mode (ink turns cream)
    "black": {"ink": "#000000", "paper": None, "accent": "#000000"},  # one colour, for light backgrounds
    "white": {"ink": "#ffffff", "paper": None, "accent": "#ffffff"},  # one colour, for dark backgrounds
}

# ---------------------------------------------------------------- shape helpers
K = 0.5522847498  # how far a cubic curve's handles reach to draw a quarter circle


def circle(cx, cy, r):
    s = Shape()
    p = s.getPen()
    p.moveTo((cx + r, cy))
    p.curveTo((cx + r, cy + K * r), (cx + K * r, cy + r), (cx, cy + r))
    p.curveTo((cx - K * r, cy + r), (cx - r, cy + K * r), (cx - r, cy))
    p.curveTo((cx - r, cy - K * r), (cx - K * r, cy - r), (cx, cy - r))
    p.curveTo((cx + K * r, cy - r), (cx + r, cy - K * r), (cx + r, cy))
    p.closePath()
    return s


def rounded_rect(x, y, w, h, r):
    s = Shape()
    p = s.getPen()
    c = K * r
    p.moveTo((x + r, y))
    p.lineTo((x + w - r, y))
    p.curveTo((x + w - r + c, y), (x + w, y + r - c), (x + w, y + r))
    p.lineTo((x + w, y + h - r))
    p.curveTo((x + w, y + h - r + c), (x + w - r + c, y + h), (x + w - r, y + h))
    p.lineTo((x + r, y + h))
    p.curveTo((x + r - c, y + h), (x, y + h - r + c), (x, y + h - r))
    p.lineTo((x, y + r))
    p.curveTo((x, y + r - c), (x + r - c, y), (x + r, y))
    p.closePath()
    return s


def letter(ch, scale, x, baseline):
    """One letter of Fraunces Black as a shape, its origin at x on the baseline."""
    s = Shape()
    gs = FONT.getGlyphSet()
    gs[FONT.getBestCmap()[ord(ch)]].draw(TransformPen(s.getPen(), (scale, 0, 0, -scale, x, baseline)))
    return op(s, Shape(), PathOp.UNION)  # tidy the contours (overlaps, direction)


def letter_centred(ch, scale, cx, baseline):
    x0, _, x1, _ = glyphs.bounds(FONT, ch)
    return letter(ch, scale, cx - (x0 + x1) / 2 * scale, baseline)


# ---------------------------------------------------------------- flattening
def flatten(layers):
    """layers: [(role, shape)] in painting order, later ones on top.
    Returns {role: shape} where each role holds only what stays visible."""
    visible = {}
    for role, shape in layers:
        for other in visible:
            visible[other] = op(visible[other], shape, PathOp.DIFFERENCE)
        visible[role] = op(visible.get(role, Shape()), shape, PathOp.UNION)
    return visible


def bounds(flat, scheme):
    """Bounding box of everything that gets painted in this scheme."""
    boxes = [s.bounds for role, s in flat.items() if SCHEMES[scheme][role] and s.bounds != (0, 0, 0, 0)]
    return (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))


def svg_paths(flat, scheme, transform=(1, 0, 0, 1, 0, 0)):
    out = ""
    for role in ("ink", "paper", "accent"):
        colour = SCHEMES[scheme][role]
        if colour is None or role not in flat:
            continue
        pen = SVGPathPen(None, ntos=lambda v: f"{v:.2f}".rstrip("0").rstrip("."))
        flat[role].draw(TransformPen(pen, transform))
        if pen.getCommands():
            out += f'<path fill="{colour}" d="{pen.getCommands()}"/>\n'
    return out


# ---------------------------------------------------------------- the symbol
# Built on the tile: size 88 between outline centres, outline 11, corner radius 12,
# stamp shadow 9 down-right. The tiles sit 40 apart; the bead fills the gap.
def tile_layers(x, y, size=88, line=11, radius=12, shadow=9):
    h = line / 2
    outer = (x - h, y - h, size + line, size + line, radius + h)
    return [
        ("ink", rounded_rect(outer[0] + shadow, outer[1] + shadow, *outer[2:])),  # stamp shadow
        ("ink", rounded_rect(*outer)),  # ink outline
        ("paper", rounded_rect(x + h, y + h, size - line, size - line, radius - h)),  # paper face
    ]


def bead_layers(cx, ys, core=21, gap=8):
    """The weld bead: rings laid one after another, each covering part of the
    last, so the earlier ones show as crescents (the ripples of a real weld)."""
    layers = []
    for y in ys:
        layers += [("paper", circle(cx, y, core + gap)), ("ink", circle(cx, y, core))]
    return layers


def symbol(small=False):
    """The main symbol, or (small=True) the cut for 16-48 px: thicker outline,
    bigger letters, three rings instead of four, so it survives a browser tab."""
    if small:
        size, line, radius, shadow, xs, y, cap, rings, core, gap = 90, 16, 14, 8, (22, 144), 79, 46, (108, 124, 140), 19, 8
    else:
        size, line, radius, shadow, xs, y, cap, rings, core, gap = 88, 11, 12, 9, (18, 146), 80, 48, (100, 116, 132, 148), 21, 8
    layers = []
    for x in xs:
        layers += tile_layers(x, y, size, line, radius, shadow)
    scale = cap / glyphs.cap_height(FONT)
    baseline = y + size / 2 + cap / 2  # capitals centred on the tile
    layers.append(("accent", letter_centred("W", scale, xs[0] + size / 2, baseline)))
    layers.append(("accent", letter_centred("d", scale, xs[1] + size / 2, baseline)))
    gap_centre = (xs[0] + size + xs[1]) / 2
    layers += bead_layers(gap_centre, rings, core, gap)
    return flatten(layers)


# ---------------------------------------------------------------- the wordmark
# "Weld" in Fraunces Black: W and d in emerald, "el" in ink, like the site's title.
# Spacing is set by eye (optical kerning), in font units per letter pair.
KERN = {"We": -40, "el": 10, "ld": 10}


def wordmark(cap=100):
    scale = cap / glyphs.cap_height(FONT)
    layers, x = [], 0.0
    text, roles = "Weld", ("accent", "ink", "ink", "accent")
    for i, (ch, role) in enumerate(zip(text, roles)):
        layers.append((role, letter(ch, scale, x, cap)))  # baseline at y = cap, so caps start at y = 0
        x += glyphs.advance(FONT, ch) * scale
        if i + 1 < len(text):
            x += KERN.get(text[i : i + 2], 0) * scale
    return flatten(layers)


# ---------------------------------------------------------------- the square icon
# Browser tabs and app icons are square, and the wide symbol shrinks to a smudge
# there. Same parts, rearranged: the W tile top-left, the d tile bottom-right,
# and the bead running across the corner where they meet.
def icon():
    size, line, radius, shadow, cap = 100, 16, 14, 8, 54
    a, b = (18, 18), (122, 122)  # outline-centre corners of the two tiles
    layers = tile_layers(*a, size, line, radius, shadow) + tile_layers(*b, size, line, radius, shadow)
    scale = cap / glyphs.cap_height(FONT)
    for ch, (x, y) in (("W", a), ("d", b)):
        layers.append(("accent", letter_centred(ch, scale, x + size / 2, y + size / 2 + cap / 2)))
    # rings along the seam, from top-right to bottom-left, each covering the last
    mid, step = (a[0] + size + b[0]) / 2, 12
    for i in (-1, 0, 1):
        cx, cy = mid - i * step, mid + i * step
        layers += [("paper", circle(cx, cy, 27)), ("ink", circle(cx, cy, 19))]
    return flatten(layers)


# ---------------------------------------------------------------- writing files
def write(name, scheme, parts, pad=4, title="Weld logo"):
    """parts: [(flat, (dx, dy))] placed on one canvas; the viewBox hugs the ink.
    The frame is always measured on the colour version, so every version of a
    file has the same size and can be swapped in place."""
    boxes = []
    for flat, (dx, dy) in parts:
        b = bounds(flat, "colour")
        boxes.append((b[0] + dx, b[1] + dy, b[2] + dx, b[3] + dy))
    x0 = min(b[0] for b in boxes) - pad
    y0 = min(b[1] for b in boxes) - pad
    x1 = max(b[2] for b in boxes) + pad
    y1 = max(b[3] for b in boxes) + pad
    w, h = x1 - x0, y1 - y0
    body = "".join(svg_paths(flat, scheme, (1, 0, 0, 1, dx - x0, dy - y0)) for flat, (dx, dy) in parts)
    (OUT / f"{name}-{scheme}.svg").write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.1f} {h:.1f}" width="{w:.0f}" height="{h:.0f}">\n'
        f"<title>{title}</title>\n{body}</svg>\n",
        encoding="utf-8",
    )


def write_adaptive(name, flat, pad=4, title="Weld"):
    """One file that follows the browser's light/dark setting: the light colours
    normally, the dark ones when the browser is dark. Used as the site's
    icon.svg (the browser-tab icon), so it never vanishes on a dark tab bar."""
    x0, y0, x1, y1 = bounds(flat, "colour")
    x0, y0, x1, y1 = x0 - pad, y0 - pad, x1 + pad, y1 + pad
    light, dark = SCHEMES["colour"], SCHEMES["dark"]
    style = (
        f".ink{{fill:{light['ink']}}}.paper{{fill:{light['paper']}}}.accent{{fill:{light['accent']}}}"
        f"@media (prefers-color-scheme: dark){{.ink{{fill:{dark['ink']}}}.paper{{fill:{dark['paper']}}}}}"
    )
    body = ""
    for role in ("ink", "paper", "accent"):
        pen = SVGPathPen(None, ntos=lambda v: f"{v:.2f}".rstrip("0").rstrip("."))
        flat[role].draw(TransformPen(pen, (1, 0, 0, 1, -x0, -y0)))
        body += f'<path class="{role}" d="{pen.getCommands()}"/>\n'
    w, h = x1 - x0, y1 - y0
    (OUT / f"{name}.svg").write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.1f} {h:.1f}" width="{w:.0f}" height="{h:.0f}">\n'
        f"<title>{title}</title>\n<style>{style}</style>\n{body}</svg>\n",
        encoding="utf-8",
    )


SYMBOL = symbol()
SMALL = symbol(small=True)
ICON = icon()
TILE_HEIGHT = 88 + 11  # outer height of a tile in the main symbol
CAP_H = round(TILE_HEIGHT * 0.7)  # the name's capitals: 7/10 of a tile
WORD = wordmark(cap=CAP_H)

sb = bounds(SYMBOL, "colour")
wb = bounds(WORD, "colour")
tile_mid = 80 + 44  # vertical centre of the tiles
cap_h = CAP_H
# Horizontal lockup: the name's capitals centred on the tiles, one tile-letter-gap away.
h_gap = 40
h_dx = sb[2] + h_gap - wb[0]
h_dy = tile_mid - cap_h / 2
# Stacked lockup: the name centred under the symbol.
s_gap = 28
s_dx = (sb[0] + sb[2]) / 2 - (wb[0] + wb[2]) / 2
s_dy = sb[3] + s_gap - wb[1]

for scheme in SCHEMES:
    write("weld-symbol", scheme, [(SYMBOL, (0, 0))], title="Weld symbol")
    write("weld-symbol-small", scheme, [(SMALL, (0, 0))], title="Weld symbol (small sizes)")
    write("weld-icon", scheme, [(ICON, (0, 0))], title="Weld icon")
    write("weld-wordmark", scheme, [(WORD, (0, 0))], title="Weld wordmark")
    write("weld-horizontal", scheme, [(SYMBOL, (0, 0)), (WORD, (h_dx, h_dy))], title="Weld logo")
    write("weld-stacked", scheme, [(SYMBOL, (0, 0)), (WORD, (s_dx, s_dy))], title="Weld logo (stacked)")

write_adaptive("weld-icon-adaptive", ICON)


# ---------------------------------------------------------------- shapes for the site
# The site draws the symbol (home page) and the wordmark (top bar) as inline SVG
# coloured by its theme, so they follow the light/dark switch. This writes their
# shapes into a TypeScript file the components read. Re-run after changing the logo.
def site_art(flat):
    x0, y0, x1, y1 = bounds(flat, "colour")
    art = {"viewBox": f"0 0 {x1 - x0:.1f} {y1 - y0:.1f}"}
    for role in ("ink", "paper", "accent"):
        if role in flat:
            pen = SVGPathPen(None, ntos=lambda v: f"{v:.1f}".rstrip("0").rstrip("."))
            flat[role].draw(TransformPen(pen, (1, 0, 0, 1, -x0, -y0)))
            if pen.getCommands():
                art[role] = pen.getCommands()
    return art


SITE_FILE = HERE.parent / "src" / "components" / "logoArt.ts"
entries = "".join(
    f"\nexport const {name} = {{\n" + "".join(f'  {k}: "{v}",\n' for k, v in site_art(flat).items()) + "} as const;\n"
    for name, flat in (("SYMBOL_ART", SYMBOL), ("WORDMARK_ART", WORD))
)
SITE_FILE.write_text(
    "// =============================================================================\n"
    "// logoArt.ts — the shapes of the Weld logo, for WeldLogo.tsx.\n"
    "//\n"
    "// GENERATED by branding/make_kit.py: don't edit by hand, re-run the script.\n"
    "// Each entry has a viewBox and one SVG path per colour role:\n"
    "//   ink     outlines, shadows, the bead, the plain letters (\"el\")\n"
    "//   paper   tile faces and the gaps between the bead's rings\n"
    "//   accent  the emerald W and d\n"
    "// WeldLogo.tsx paints each role with the site's theme colours.\n"
    "// =============================================================================\n"
    + entries,
    encoding="utf-8",
)

print("wrote", OUT)
print("wrote", SITE_FILE)
