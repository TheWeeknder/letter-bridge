# branding/

Weld's logo: the finished files, the scripts that draw them, and the sketches that led there.

**Using the logo?** Go to [`kit/`](kit/) and read [`kit/GUIDELINES.md`](kit/GUIDELINES.md).

| Path | What it is |
|---|---|
| `kit/logo/` | The final logo files (SVG): horizontal, stacked, symbol, small symbol, square icon and wordmark, each in colour, dark, black and white |
| `kit/png/` | The same files as transparent PNGs, 1200 px wide |
| `kit/icons/` | Favicon, app icons, web manifest and the `<head>` snippet (copies live in the site: `src/app/favicon.ico`, `icon.svg`, `apple-icon.png`, `public/icons/`) |
| `kit/presentation/` | The presentation board (HTML) and its slides (PNG) |
| `kit/GUIDELINES.md` | How to use the logo: clear space, sizes, colours, don'ts |
| `make_kit.py` | **Draws every file in `kit/logo/`.** Change the logo here, then re-run it |
| `glyphs.py` | Helper: copies letters out of a font file as shapes |
| `fonts/` | Fraunces (the logo's font) and its open licence |
| `make_concepts.py`, `concepts/`, `concepts-*.png` | Exploration rounds 1–3 (kept for history) |
| `font_study.py`, `font-study/`, `font-study.png` | The font comparison that picked Fraunces Black |
| `renders/` | Scratch renders made while checking the drawings |

## Rebuilding the logo

```bash
pip install fonttools skia-pathops   # once
python branding/make_kit.py          # redraws kit/logo/*.svg
```

The PNGs, icons and presentation are made from those SVGs with the
[logo-design skill](https://github.com/kaankiziltug/logo-design-skill)'s scripts
(`render_png.py`, `export_variants.py`, `presentation_board.py`), so re-run those
after changing the logo.
