# Weld: logo guidelines

How to use the Weld logo. Short on purpose: if something isn't covered here, keep it simple and ask.

## 1. The logo

**The idea:** a Weld puzzle in one picture. The start letter **W** and the end letter **d** sit on two paper tiles, welded together by a bead of overlapping rings (the ripples of a real weld). As in the site's title, the given letters are emerald and the part in between is plain.

| Version | File | Use it for |
|---|---|---|
| **Horizontal** (main) | `logo/weld-horizontal-*.svg` | Headers, banners, anywhere wide |
| **Stacked** | `logo/weld-stacked-*.svg` | Square-ish spaces: posters, splash screens, social images |
| **Symbol** | `logo/weld-symbol-*.svg` | When the name is already nearby |
| **Symbol, small cut** | `logo/weld-symbol-small-*.svg` | The symbol between 40 and 64 px wide: thicker outlines, three rings |
| **Icon** (square) | `logo/weld-icon-*.svg` | Browser tabs, app icons, avatars: the same parts arranged in a square |
| **Wordmark** | `logo/weld-wordmark-*.svg` | Text-only spots, such as footers |

Each version comes in four colourways:

| Suffix | Looks like | Put it on |
|---|---|---|
| `-colour` | Paper tiles, ink outlines, emerald letters | Light backgrounds (the cream page, white) |
| `-dark` | Dark tiles, cream outlines, emerald letters | Dark backgrounds (the dark-mode page) |
| `-black` | All black, with real cut-outs | One-colour printing, stamps, engraving, on light backgrounds |
| `-white` | All white, with real cut-outs | One-colour use on dark backgrounds or photos |

PNG copies (1200 px wide, transparent) are in `png/`. The web icon set is in `icons/` (see section 7).

## 2. Clear space

Leave empty space on every side of the logo **at least the height of the W on the tile**. The space grows and shrinks with the logo; never use a fixed distance.

## 3. Minimum size

| Version | Screen | Print |
|---|---|---|
| Horizontal | 140 px wide | 35 mm wide |
| Stacked | 80 px wide | 20 mm wide |
| Symbol | 64 px wide (smaller: use the small cut, down to 40 px) | 15 mm wide |
| Icon | 16 px (browser tab) | 6 mm |
| Wordmark | 60 px wide | 15 mm wide |

Below 40 px, switch from the symbol to the **icon**: the wide symbol becomes a smudge in a square space.

## 4. Colour

These are the site's own colours (`src/app/globals.css`).

| Name | Role in the logo | HEX | RGB | CMYK (approx.) |
|---|---|---|---|---|
| Emerald | The W and d | `#10b981` | 16 185 129 | 91 0 30 27 |
| Ink | Outlines, shadows, bead, "el" (light mode) | `#1f1c1a` | 31 28 26 | 0 10 16 88 |
| Paper | Tile faces, gaps between the rings (light mode) | `#fffdf8` | 255 253 248 | 0 1 3 0 |
| Cream | Page and app-icon background | `#f1ede6` | 241 237 230 | 0 2 5 5 |
| Cream ink | Outlines, shadows, bead, "el" (dark mode) | `#efe9df` | 239 233 223 | 0 3 7 6 |
| Dark paper | Tile faces (dark mode) | `#2a2824` | 42 40 36 | 0 5 14 84 |
| Dark page | Dark-mode background | `#1b1a18` | 27 26 24 | n/a |

The CMYK values are straight conversions. For real printing, ask the printer to match the emerald by eye, or pick the nearest Pantone from a swatch book (no Pantone has been chosen yet). Emerald text on cream is low-contrast at small sizes. That's why the logo has minimum sizes, and why it uses emerald only for the big letters.

**Approved pairs:** `-colour` on cream or white · `-dark` on the dark page or ink · `-white` on emerald, ink or a calm photo · `-black` on cream or white.

## 5. Typography

- **Logo letters:** Fraunces Black, soft style (variable font settings: weight 900, optical size 144, soft 100, wonk 0). The letters are already drawn as shapes in every file, so nobody needs the font to use the logo. The font file and its licence (SIL Open Font License, which allows logo use) are in `../fonts/`.
- **The site** keeps its own fonts: Shippori Mincho for headings and Atkinson Hyperlegible for body text and game letters (see DESIGN.md). The top-bar title can switch to Fraunces Black later to match the logo, but that hasn't been done yet.

## 6. Don'ts

- Don't stretch, squash, rotate or tilt the logo.
- Don't recolour it outside the table above, or swap which parts are emerald.
- Don't add effects: no extra shadows, glows, gradients or outlines. The stamp shadow is already part of the logo.
- Don't rearrange the parts, change the letters on the tiles, or resize the name relative to the symbol.
- Don't type "Weld" in a font to fake the wordmark. Use the files.
- Don't put the colour version on busy photos. Use `-white` or `-black` on a calm area instead.

## 7. Web icons

`icons/` holds a ready-made set built from the square icon on the cream background:
`favicon.ico` (16/32/48), `favicon.svg`, `favicon-16/32/48.png`, `apple-touch-icon.png` (180), `icon-192.png`, `icon-512.png`, `maskable-512.png`, `site.webmanifest` and `head-snippet.html` (the `<link>` tags).

**In the site:** `src/app/favicon.ico`, `src/app/apple-icon.png` and `public/icons/` (192, 512, maskable) are copies of these files. `src/app/icon.svg` is `logo/weld-icon-adaptive.svg`: one icon that switches to the dark colours when the browser is dark, so it never vanishes on a dark tab bar. Next.js links them itself; `src/app/manifest.ts` lists the `public/icons/` files. After changing the logo, copy the new files over again.

## 8. Handover notes

- **Source of truth:** every logo file is generated by `branding/make_kit.py` (it needs `pip install fonttools skia-pathops`). Change a number there and re-run it; don't edit the SVGs by hand. The SVGs contain only filled shapes: no strokes, masks, live text or images.
- **Checks run:** the skill's SVG audit (scores 83–91; the remaining warnings are the font's own hand-drawn W angles and the point count of serif letters), the size ladder and pixel test at 16/32/48 px, the backgrounds test, and dark mode. The one-colour files use real cut-outs, checked by rendering them.
- **Open items:** a professional trademark search before registering the name or mark · choosing a Pantone for print · optionally switching the top-bar title to Fraunces Black.
- **Exploration history:** the rounds that led here are in `branding/concepts/`, `branding/font-study/` and the sheets `branding/concepts-*.png` and `branding/font-study.png`.
