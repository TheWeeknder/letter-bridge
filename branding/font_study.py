"""
font_study.py - the green-letters Seam logo drawn in several serif fonts.

What it is: a one-off comparison, to choose the logo's font before building the kit.
Why: a heavier serif could make W and d sturdier on the tiles; seeing them side
by side, at real sizes, is the fastest way to decide.

Run:  python branding/font_study.py <folder with the .ttf files>
Writes branding/font-study/*.svg (symbol and "Weld" lockup per font).
"""

import sys
from pathlib import Path

import glyphs

FONTS = Path(sys.argv[1])
OUT = Path(__file__).parent / "font-study"
OUT.mkdir(exist_ok=True)

INK, PAPER, EMERALD = "#1f1c1a", "#fffdf8", "#10b981"

CANDIDATES = [
    ("1-shippori-bold", "ShipporiMincho-Bold.ttf", None),  # what the drafts use (title family)
    ("2-shippori-extrabold", "ShipporiMincho-ExtraBold.ttf", None),  # same family, heaviest weight
    ("3-fraunces-black", "Fraunces-VF.ttf", {"wght": 900, "opsz": 144, "SOFT": 100, "WONK": 0}),
    ("4-young-serif", "YoungSerif-Regular.ttf", None),
]


def symbol(font):
    """Concept A5: two stamped paper tiles, emerald W and d, ink bead between."""
    body = ""
    for x in (18, 146):  # stamp shadows, then tiles
        body += f'<rect x="{x + 9}" y="89" width="88" height="88" rx="12" fill="{INK}"/>\n'
    for x in (18, 146):
        body += f'<rect x="{x}" y="80" width="88" height="88" rx="12" fill="{PAPER}" stroke="{INK}" stroke-width="11"/>\n'
    scale = 48 / glyphs.cap_height(font)  # every font gets the same capital height
    for ch, cx in (("W", 62), ("d", 190)):
        body += f'<path d="{glyphs.centred(font, ch, scale, cx, 148)}" fill="{EMERALD}"/>\n'
    for y in (100, 116, 132, 148):
        body += f'<circle cx="128" cy="{y}" r="25" fill="{INK}" stroke="{PAPER}" stroke-width="8"/>\n'
    return body


def lockup(font):
    """Symbol, then the name with W and d in emerald (like the site's title)."""
    scale = 100 / glyphs.cap_height(font)
    words, width = glyphs.word(font, "Weld", scale, 0, 0, [EMERALD, INK, INK, EMERALD])
    total = 256 + 24 + width + 16
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {total:.0f} 256" width="{total:.0f}" height="256">\n'
        f"{symbol(font)}<g transform=\"translate(280 178)\">{words}</g></svg>\n"
    )


for name, file, variation in CANDIDATES:
    font = glyphs.load(FONTS / file, variation)
    (OUT / f"{name}.svg").write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">\n{symbol(font)}</svg>\n',
        encoding="utf-8",
    )
    (OUT / f"{name}-lockup.svg").write_text(lockup(font), encoding="utf-8")
print("wrote", OUT)
