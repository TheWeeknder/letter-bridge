"""
make_concepts.py - draws the Weld logo concepts as SVG files.

Round 1: A (Seam), B (Fused W), C (Welded wordmark).
Round 2: variations on A with the game's letters on the tiles (A2, A3, A4).
Round 3: A in the title's colours - emerald W and d, plain "el" seam (A5, A6),
         each also in dark mode. Needs the site's font in .next/ (run npm run dev once).

What it is: a small script that writes the logo drafts into branding/concepts/.
Why a script instead of hand-written SVG: the shapes are built from geometry
(lines offset by a stroke width, their crossing points), so computing them keeps
every angle and thickness exact, and changing one number redraws a whole concept.

Run it from the project root:  python branding/make_concepts.py
"""

from pathlib import Path

OUT = Path(__file__).parent / "concepts"
OUT.mkdir(exist_ok=True)

# Brand colours (from src/app/globals.css)
INK = "#1f1c1a"  # foreground ink
PAPER = "#fffdf8"  # brightest paper
EMERALD = "#10b981"  # accent (emerald-500)


def svg(width, body, height=256):
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" '
        f'width="{width}" height="{height}">\n{body}\n</svg>\n'
    )


def save(name, content):
    (OUT / name).write_text(content, encoding="utf-8")


# ---------------------------------------------------------------- geometry helpers
def offset_line(p, q, d):
    """The line p->q moved sideways by d (left of the direction of travel)."""
    dx, dy = q[0] - p[0], q[1] - p[1]
    length = (dx * dx + dy * dy) ** 0.5
    nx, ny = -dy / length * d, dx / length * d
    return (p[0] + nx, p[1] + ny), (q[0] + nx, q[1] + ny)


def intersect(a, b):
    """Where two infinite lines (each given by two points) cross."""
    (x1, y1), (x2, y2) = a
    (x3, y3), (x4, y4) = b
    den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4)
    t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / den
    return (x1 + t * (x2 - x1), y1 + t * (y2 - y1))


def horizontal(y):
    return ((0, y), (1, y))


def pts(points):
    return " ".join(f"{x:.2f},{y:.2f}" for x, y in points)


def v_shape(left_top, bottom, right_top, thick, top_y, bottom_y):
    """A solid V: two thick arms meeting at the bottom, cut flat at top and bottom."""
    h = thick / 2
    l_out = offset_line(left_top, bottom, h)  # outer edge of the left arm
    l_in = offset_line(left_top, bottom, -h)
    r_in = offset_line(bottom, right_top, -h)
    r_out = offset_line(bottom, right_top, h)
    top, base = horizontal(top_y), horizontal(bottom_y)
    return [
        intersect(l_out, top),
        intersect(l_in, top),
        intersect(l_in, r_in),  # the inner notch of the V
        intersect(r_in, top),
        intersect(r_out, top),
        intersect(r_out, base),
        intersect(l_out, base),
    ], (l_in, l_out, r_in, r_out)


# ---------------------------------------------------------------- Concept A: Seam
# Two letter tiles (the start letter and the end letter) welded together by a bead
# of overlapping rings, like a real weld seen from above.
def concept_a(colour):
    fill_tile = PAPER if colour else "#ffffff"
    bead = EMERALD if colour else "#8a8a8a"
    ink = INK if colour else "#000000"
    s, r, sw = 9, 12, 11  # stamp shadow offset, tile corner radius, outline width
    tiles = ""
    # Two separate tiles with a clear gap, so they don't read as one bar.
    for x in (18, 146):
        tiles += f'<rect x="{x + s}" y="{80 + s}" width="88" height="88" rx="{r}" fill="{ink}"/>\n'
    for x in (18, 146):
        tiles += (
            f'<rect x="{x}" y="80" width="88" height="88" rx="{r}" fill="{fill_tile}" '
            f'stroke="{ink}" stroke-width="{sw}"/>\n'
        )
    # The bead: rings drawn top to bottom, each overlapping the one before, so the
    # earlier ones show as crescents (the ripple pattern of a real weld).
    rings = "".join(
        f'<circle cx="128" cy="{y}" r="25" fill="{bead}" stroke="{ink}" stroke-width="8"/>\n'
        for y in (100, 116, 132, 148)
    )
    return tiles + rings


# ---------------------------------------------------------------- Concept B: Fused W
# A W made of two V's that overlap in the middle; the overlap is the weld.
def concept_b(colour):
    ink = INK if colour else "#000000"
    weld = EMERALD if colour else "#8a8a8a"
    t, top, base = 34, 58, 198
    v1, e1 = v_shape((30, top), (92, base), (154, top), t, top, base)
    v2, e2 = v_shape((102, top), (164, base), (226, top), t, top, base)
    # Overlap of V1's right arm and V2's left arm: a parallelogram of four edge lines.
    r_in, r_out = e1[2], e1[3]
    l_in, l_out = e2[0], e2[1]
    overlap = [intersect(r_in, l_out), intersect(r_in, l_in), intersect(r_out, l_in), intersect(r_out, l_out)]
    return (
        f'<polygon points="{pts(v1)}" fill="{ink}"/>\n'
        f'<polygon points="{pts(v2)}" fill="{ink}"/>\n'
        f'<polygon points="{pts(overlap)}" fill="{weld}"/>\n'
    )


# ---------------------------------------------------------------- Wordmark letters
# Monoline geometric lowercase "weld": stroke 26, x-height 100, baseline y=180.
SW = 26


def word_letters(ink, fused, weld_colour=None, x0=0):
    """The four letters. fused=True runs the e's crossbar into the l (Concept C)."""
    g = f'<g fill="none" stroke="{ink}" stroke-width="{SW}" stroke-linecap="round" stroke-linejoin="round" transform="translate({x0} 0)">\n'
    # w: one zigzag line
    # every stroke at exactly 75 degrees (horizontal step = rise / tan 75)
    g += '<polyline points="20,82 45.72,178 67.16,98 88.60,178 114.32,82"/>\n'
    # e: a circle that opens at the lower right, with a crossbar
    cx, cy, r = 212, 130, 50
    import math

    a = math.radians(38)
    ex, ey = cx + r * math.cos(a), cy + r * math.sin(a)
    g += f'<path d="M {cx + r} {cy} A {r} {r} 0 1 0 {ex:.2f} {ey:.2f}"/>\n'
    bar_end = 300 if fused else cx + r
    g += f'<line x1="{cx - r}" y1="{cy}" x2="{bar_end}" y2="{cy}"/>\n'
    # l: a straight stem
    g += '<line x1="300" y1="40" x2="300" y2="180"/>\n'
    # d: a round bowl with a stem
    g += '<circle cx="395" cy="130" r="50"/>\n<line x1="445" y1="40" x2="445" y2="180"/>\n'
    g += "</g>\n"
    if fused and weld_colour:
        g += f'<circle cx="{300 + x0}" cy="130" r="17" fill="{weld_colour}"/>\n'
    return g


# ---------------------------------------------------------------- Concept C: Welded wordmark
def concept_c(colour):
    ink = INK if colour else "#000000"
    weld = EMERALD if colour else "#8a8a8a"
    # moved down 18 so the word sits on the optical centre of the canvas
    letters = word_letters(ink, fused=True, weld_colour=weld, x0=6)
    return f'<g transform="translate(0 18)">{letters}</g>'


def lockup(symbol_body, colour):
    """Symbol on the left, plain wordmark on the right."""
    ink = INK if colour else "#000000"
    words = word_letters(ink, fused=False)
    return svg(
        800,
        f"{symbol_body}\n<g transform=\"translate(290 32) scale(0.75)\">{words}</g>",
    )


for colour, suffix in ((False, ""), (True, "-colour")):
    save(f"a-seam{suffix}.svg", svg(256, concept_a(colour)))
    save(f"b-fused-w{suffix}.svg", svg(256, concept_b(colour)))
    save(f"c-welded-wordmark{suffix}.svg", svg(476, concept_c(colour)))
    save(f"a-seam-lockup{suffix}.svg", lockup(concept_a(colour), colour))
    save(f"b-fused-w-lockup{suffix}.svg", lockup(concept_b(colour), colour))


# ================================================================ Round 2: variations on A
# The tiles now carry the game's letters: an uppercase start letter (W) and a
# lowercase end letter (d), exactly like a Weld puzzle. Three ways to join them.
LETTER_SW = 11  # stroke width of the letters on the tiles


def letter_w(cx, cy, ink):
    """Uppercase W centred on (cx, cy): one zigzag line, all strokes at the same angle."""
    # every stroke at exactly 75 degrees: horizontal step = rise / tan(75) (44 -> 11.79, 34 -> 9.11)
    p = [(cx - 20.9, cy - 22), (cx - 9.11, cy + 22), (cx, cy - 12), (cx + 9.11, cy + 22), (cx + 20.9, cy - 22)]
    return (
        f'<polyline points="{pts(p)}" fill="none" stroke="{ink}" stroke-width="{LETTER_SW}" '
        'stroke-linecap="round" stroke-linejoin="round"/>\n'
    )


def letter_d(cx, cy, ink):
    """Lowercase d centred on (cx, cy): a round bowl and a tall stem."""
    return (
        f'<g fill="none" stroke="{ink}" stroke-width="{LETTER_SW}" stroke-linecap="round">'
        f'<circle cx="{cx}" cy="{cy + 5}" r="17"/>'
        f'<line x1="{cx + 17}" y1="{cy - 24}" x2="{cx + 17}" y2="{cy + 22}"/></g>\n'
    )


def two_tiles(ink, fill_tile, xs=(18, 146), y=80, size=88, s=9, r=12, sw=11):
    """Two stamped tiles (shadow first, then the paper tile with its ink outline)."""
    out = "".join(f'<rect x="{x + s}" y="{y + s}" width="{size}" height="{size}" rx="{r}" fill="{ink}"/>\n' for x in xs)
    out += "".join(
        f'<rect x="{x}" y="{y}" width="{size}" height="{size}" rx="{r}" fill="{fill_tile}" '
        f'stroke="{ink}" stroke-width="{sw}"/>\n'
        for x in xs
    )
    return out


def palette(colour):
    if colour:
        return INK, PAPER, EMERALD
    return "#000000", "#ffffff", "#8a8a8a"


# A2: the joint is an emerald patch with "el" on it - the letters you'd type to
# weld W to d. The e's bar runs into the l, as in Concept C. Tilted like a sticker.
def concept_a2(colour):
    ink, paper, accent = palette(colour)
    body = two_tiles(ink, paper)
    body += letter_w(62, 124, ink) + letter_d(190, 124, ink)
    patch = (
        f'<rect x="{94 + 6}" y="{101 + 6}" width="64" height="46" rx="8" fill="{ink}"/>'
        f'<rect x="94" y="101" width="64" height="46" rx="8" fill="{accent}" stroke="{ink}" stroke-width="8"/>'
        f'<g fill="none" stroke="{ink}" stroke-width="7" stroke-linecap="round">'
        f'<path d="M 128 127 A 12 12 0 1 0 125.4 134.5"/>'  # the e's round body, open at the lower right
        f'<line x1="104" y1="127" x2="140" y2="127"/>'  # the crossbar, running into the l
        f'<line x1="140" y1="109" x2="140" y2="139"/></g>'  # the l
    )
    body += f'<g transform="rotate(-6 126 124)">{patch}</g>\n'
    return body


# A3: the original bead of rings, now between lettered tiles.
def concept_a3(colour):
    ink, paper, accent = palette(colour)
    body = two_tiles(ink, paper)
    body += letter_w(62, 124, ink) + letter_d(190, 124, ink)
    body += "".join(
        f'<circle cx="128" cy="{y}" r="25" fill="{accent}" stroke="{ink}" stroke-width="8"/>\n'
        for y in (100, 116, 132, 148)
    )
    return body


# A4: no bead at all - the tiles overlap, and the overlap (emerald) is the weld.
def concept_a4(colour):
    ink, paper, accent = palette(colour)
    size, s, sw, r = 96, 9, 11, 12
    left, right = 49, 111  # 34 px of overlap
    ly, ry = 66, 86  # the second tile sits lower, like a sticker stuck over the first
    tiles = ((left, ly), (right, ry))
    body = "".join(f'<rect x="{x + s}" y="{y + s}" width="{size}" height="{size}" rx="{r}" fill="{ink}"/>\n' for x, y in tiles)
    body += "".join(f'<rect x="{x}" y="{y}" width="{size}" height="{size}" rx="{r}" fill="{paper}"/>\n' for x, y in tiles)
    body += f'<rect x="{right}" y="{ry}" width="{left + size - right}" height="{ly + size - ry}" fill="{accent}"/>\n'
    body += "".join(
        f'<rect x="{x}" y="{y}" width="{size}" height="{size}" rx="{r}" fill="none" stroke="{ink}" stroke-width="{sw}"/>\n'
        for x, y in tiles
    )
    # letters centred on the part of each tile that isn't covered
    body += letter_w((left + right) / 2, ly + size / 2, ink)
    body += letter_d(left + size + (right + size - left - size) / 2, ry + size / 2, ink)
    return body


for colour, suffix in ((False, ""), (True, "-colour")):
    save(f"a2-el-patch{suffix}.svg", svg(256, concept_a2(colour)))
    save(f"a3-lettered-seam{suffix}.svg", svg(256, concept_a3(colour)))
    save(f"a4-overlap{suffix}.svg", svg(256, concept_a4(colour)))


# ================================================================ Round 3: Seam in the title's colours
# The site's title is "Weld" in Shippori Mincho with the W and d in emerald and
# "el" in the plain text colour (AppShell). These drafts bring that into Seam.
# DRAFT ONLY: the letters are live <text> in the site's own font file, embedded
# so Chrome renders the real serif. The final logo converts them to paths.
import base64

FONT_FILE = Path(__file__).parent.parent / ".next/dev/static/media/eaaf8a8bee075a32-s.p.40jux-1z3fj62.woff2"
FONT_CSS = (
    "<style>@font-face{font-family:'WeldSerif';font-weight:700;src:url(data:font/woff2;base64,"
    + base64.b64encode(FONT_FILE.read_bytes()).decode()
    + ") format('woff2');}</style>\n"
)

# Dark-mode colours from globals.css
DARK_BG, DARK_PAPER, DARK_INK = "#1b1a18", "#2a2824", "#efe9df"


def serif_letter(ch, cx, colour):
    """One Shippori Mincho 700 letter, centred on a tile (baseline set by eye)."""
    return (
        f'<text x="{cx}" y="148" font-family="WeldSerif" font-weight="700" font-size="64" '
        f'text-anchor="middle" fill="{colour}">{ch}</text>\n'
    )


def seam(ink, tile_fill, letter, ring_fill, ring_stroke, bg=None):
    """Concept A's tiles and bead, with W and d on the tiles."""
    body = f'<rect width="256" height="256" fill="{bg}"/>\n' if bg else ""
    body += two_tiles(ink, tile_fill)
    body += serif_letter("W", 62, letter) + serif_letter("d", 190, letter)
    body += "".join(
        f'<circle cx="128" cy="{y}" r="25" fill="{ring_fill}" stroke="{ring_stroke}" stroke-width="8"/>\n'
        for y in (100, 116, 132, 148)
    )
    return FONT_CSS + body


# A5: emerald letters on paper tiles; the bead is the plain "el" in the middle,
# filled with the text colour (ink in light mode, cream in dark mode).
def concept_a5(mode):
    if mode == "grey":
        return seam("#000000", "#ffffff", "#8a8a8a", "#000000", "#ffffff")
    if mode == "light":
        return seam(INK, PAPER, EMERALD, INK, PAPER)
    return seam(DARK_INK, DARK_PAPER, EMERALD, DARK_INK, DARK_PAPER, bg=DARK_BG)


# A6: emerald tiles with dark letters (text on emerald is always dark); the bead
# is a pale seam between them.
def concept_a6(mode):
    if mode == "grey":
        return seam("#000000", "#8a8a8a", "#000000", "#ffffff", "#000000")
    if mode == "light":
        return seam(INK, EMERALD, INK, PAPER, INK)
    return seam(DARK_INK, EMERALD, INK, DARK_INK, DARK_BG, bg=DARK_BG)


for mode, suffix in (("grey", ""), ("light", "-colour"), ("dark", "-dark")):
    save(f"a5-green-letters{suffix}.svg", svg(256, concept_a5(mode)))
    save(f"a6-green-tiles{suffix}.svg", svg(256, concept_a6(mode)))
# Concept A itself in dark mode, for a fair comparison
save(
    "a-seam-dark.svg",
    svg(256, f'<rect width="256" height="256" fill="{DARK_BG}"/>\n'
        + concept_a(True).replace(INK, DARK_INK).replace(PAPER, DARK_PAPER)),
)

print("wrote concepts to", OUT)
