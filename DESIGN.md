# DESIGN.md

The visual design spec for Weld: colours, type, spacing, corners, shadows, buttons, cards, layout and motion.

**Why this file exists:** so every screen is built from the same small set of values. The values are defined once, as Tailwind theme tokens in [`src/app/globals.css`](src/app/globals.css). This file explains what each token is for. When you build a screen, use the theme classes (`bg-panel`, `rounded-card`, `shadow-stamp`…), not raw hex codes or one-off pixel sizes.

The file has two parts:
1. **The look and where it comes from**: the reference, and what we took from it.
2. **Weld spec**: the tokens we actually use, and the Tailwind class for each.

---

## 1. The look

**In one sentence:** warm paper, ink outlines, and cards and buttons drawn like stickers: a 2px ink outline with a solid "stamp" shadow offset to the bottom right, under calm serif headings.

**Reference:** the stats card and pages of [decoydle.com](https://decoydle.com/) (a daily trivia game). Its CSS gave the exact palette and shape values below.

### What we take, and what we don't
**We take the design language:**
- a warm cream page (charcoal in dark mode) with slightly lighter "paper" cards
- 2px ink outlines on cards, buttons, tiles and text boxes
- solid offset stamp shadows (no blur), and buttons that slide into their shadow when pressed
- a serif for headings and big numbers over a plain sans body
- small playful touches: stickers, and a few elements tilted a few degrees as if stuck on by hand
- the stats card layout: three numbers, then two, then a horizontal bar chart, then a divider and an action

**We keep Weld's own identity:**
- **emerald** as the single accent colour (decoydle's pink / yellow / lime / blue set is not adopted)
- **Atkinson Hyperlegible** for body text and game letters, because the start letter is uppercase and the end letter lowercase, so `I` and `l` must never look alike
- its own wordmark, game screens and copy

**History:** Weld first used a flat, Wordle-like look (white page, pill buttons, slab headings). Those reference screenshots are still in `design-ref/`, but they no longer describe the app.

---

## 2. Weld spec (the tokens)

All tokens live in [`src/app/globals.css`](src/app/globals.css).

Colours are CSS variables with a light and a dark value, so one class works in both modes:
- `bg-panel` is light paper in light mode and dark paper in dark mode.
- No `dark:` variant is needed for these colours, and don't use one: Tailwind's `dark:` follows the device only, so it would ignore the switch. Add a token instead.
- **Which mode:** the app follows the device until the player taps the sun/moon switch in the top bar. That choice is saved (localStorage) and set on `<html>` as `data-theme="light|dark"`, which beats the device setting. A script in `layout.tsx` applies it before the first paint, so there's no flash. Switching cross-fades the whole page over 300ms with the View Transitions API; older browsers and reduced motion switch instantly. `color-scheme` is set per mode so scrollbars and form controls match. The two dark blocks in `globals.css` (`[data-theme="dark"]` and the device media query) must stay identical.
- **Ink flips in dark mode:** `foreground` is near-black on cream and light cream on charcoal. Outlines (`border-foreground`) and stamp shadows use it, so in dark mode cards get light outlines and light shadows.
- **Naming:** the paper colours are `panel` and `paper`, not `card` and `tile`. Tailwind would confuse those with the `text-tile` size and the `shadow-card` shadow (a colour token named `tile` turned `text-tile` letters white).

### Colour
| Token → class | Light | Dark | Use for |
|---|---|---|---|
| `background` → `bg-background` | `#f1ede6` | `#1b1a18` | The page (warm cream / charcoal) |
| `foreground` → `text-foreground`, `border-foreground` | `#1f1c1a` | `#efe9df` | Normal text, **and** ink outlines and stamp shadows |
| `panel` → `bg-panel` | `#fbf9f4` | `#252320` | Cards, panels, secondary buttons, idle keys |
| `paper` → `bg-paper` | `#fffdf8` | `#2a2824` | The brightest paper: letter tiles, text boxes, the timer track |
| `surface-muted` → `bg-surface-muted` | `#e9e3d8` | `#38352f` | Sunken areas: hover fills, chart bar tracks. (Dark is a touch lighter than the reference so tracks show on cards.) |
| `muted` → `text-muted` | `#6a645a` | `#a9a195` | Captions, hints (5:1 and 6.8:1 on the page) |
| `line` → `border-line`, `divide-line` | `#d8d0c2` | `#3d3a34` | Thin dividers **inside** a card (rows, cells, the footer rule) |
| `tile-border` | `#d8d0c2` | `#4d473f` | Spare quiet border (no longer used by tiles) |
| `key` → `bg-key` | `#e9e3d8` | `#3d3a34` | Spare neutral fill |
| `ink` → `bg-ink` / `on-ink` | `#1f1c1a` / `#fbf9f4` | flipped | A strong dark fill and its text (also the selected Stats tab uses `bg-foreground text-background`) |
| `accent` → `bg-accent` | emerald-500 | emerald-500 | Main action, good news, matched tiles, selected keys, stickers |
| `on-accent` → `text-on-accent` | `#1f1c1a` | `#1f1c1a` | Text on emerald: always dark. White on emerald is only 2.5:1; dark is 6.9:1 |
| `accent-text` → `text-accent-text` | emerald-700 | emerald-400 | Small green text ("Best: 12", "starts with" once matched) |
| `danger` → `text-danger`, `bg-danger`, `border-danger` | red-700 | red-400 | Problems only: wrong word, errors, the last 30% of the timer. (red-700 in light: red-600 is only 4.1:1 on cream) |
| `warning-text` → `text-warning-text` | amber-800 | amber-400 | Heads-up notices: connection lost, the localhost tip |
| `near` → `bg-near` | amber-400 | amber-400 | The Daily Weld's "close" square (🟨), always inside an ink outline. A fill, never text |

**Rules**
- Emerald is for the main action and good news. Red is only for problems.
- Text on emerald is always `text-on-accent` (dark), never white.
- Don't use `text-accent` for small text: emerald-500 is too light on cream. Use `text-accent-text`. (The big wordmark is the exception.)
- Don't add new colours in a component. Add a token here first.

### Fonts
| Class | Font | Use for |
|---|---|---|
| `font-sans` (default) | Atkinson Hyperlegible Next | Body, buttons, labels, game letters, words |
| `font-display` | Shippori Mincho 500 / 700 | Screen titles, section headings, big numbers (scores, stats, the 3 · 2 · 1) |

Shippori Mincho is a free (SIL Open Font Licence) serif, the same one the reference uses. Both fonts are loaded in [`src/app/layout.tsx`](src/app/layout.tsx) through `next/font`, so they're served from our own site. **Words stay in Atkinson** even in a serif context (e.g. the "Longest" stat cell passes `word`), so `I` / `l` stay distinct.

### Type scale
| Role | Class | Size |
|---|---|---|
| Final score (game over, summary, room results) | `font-display text-8xl font-bold` | 96px |
| Playing letters | `text-7xl font-bold` (Atkinson) | 72px |
| Live score while playing | `font-display text-5xl font-bold` | 48px |
| 3 · 2 · 1 (inside its badge) | `font-display text-countdown font-bold` | 88px |
| Game name, big | `font-display text-wordmark` | 44px |
| Game name in the top bar | `WeldWordmark` (logo, Fraunces Black as shapes) `h-6` / `compact:h-5` | 24 / 20px tall |
| Screen title (one per screen) | `font-display text-display` (`ScreenHeader`) | 40px |
| Big choice / stat number | `font-display text-headline` | 32px |
| Section heading | `font-display text-section` (`SectionHeading`, sentence case) | 22px |
| Tile letter (small tiles) | `text-tile font-bold` | 32px |
| Key label | `text-keycap font-bold` | 20px |
| Body | `text-base` | 16px |
| Caption | `text-sm text-muted` / `text-xs` | 14 / 12px |

### Shape: outlines, corners, shadows
**Outline:** `INK_EDGE` (`border-2 border-foreground`) on every card, button, key, tile, chip, text box and the timer track. Thin `border-line` lines are only for dividers inside a card.

| Corners | Class | Radius |
|---|---|---|
| Small things: chart bars, stickers, letter tiles | `rounded-key` | 5px (tiles stay square, just softened) |
| Buttons, mode keys, text boxes, the Stats tabs | `rounded-button` | 12px |
| Cards and panels | `rounded-card` | 14px |
| Chips, icon buttons, quiet buttons, the timer track, the countdown badge | `rounded-full` | Round |

| Shadow | Class | Value | Use for |
|---|---|---|---|
| Big stamp | `shadow-stamp-lg` | `5px 5px 0` ink | Cards, playing tiles, the QR frame, the countdown badge |
| Stamp | `shadow-stamp` | `3px 3px 0` ink | Buttons, keys, list cards, stat cards, small tiles, text boxes |
| Small stamp | `shadow-stamp-sm` | `1px 1px 0` ink | A pressed button, chips, the timer track |
| Emerald / red stamp | `shadow-stamp-accent` / `shadow-stamp-danger` | `3px 3px 0` | A focused text box / after a wrong try |
| Soft float | `shadow-card` | `0 4px 23px rgb(0 0 0 / .2)` | Spare (unused: dialogs use the big stamp, like every card) |

**The press:** a stamped button (`BUTTON_BASE`, `CHOICE_KEY`) slides 2px down-right into its shadow while held (`active:` translate + `shadow-stamp-sm`), not when disabled, and without the slide under reduced motion.

### Spacing and sizes
**Spacing:** Tailwind's default 4px scale. Leave room for shadows: things with a stamp shadow sit at least `gap-2` apart.

| Use | Class |
|---|---|
| Between keys | `gap-2.5` |
| Between small tiles (room code) | `gap-2` |
| Inside a card | `p-4` (mode cards) / `p-5` (stats card) |
| Between screen sections | `gap-8` |

| Thing | Class | Size |
|---|---|---|
| Playing tile | `size-hero-tile` (`size-tile` on compact) | 96×96 (62×62) |
| Small tile (landing, room code) | `size-tile` | 62×62 |
| Mini tile (a pair in a list: daily results) | `LetterTile size="mini"` (`size-9 text-xl shadow-stamp-sm`) | 36×36 |
| Rating square | `RatingSquare` (`size-5`, `size="lg"`: `size-8`, `size="xs"`: `size-3`) | 20×20 / 32×32 / 12×12 (xs: the board's rows, with a tighter `gap-0.5` in `RatingRow`) |
| Countdown badge | `size-countdown` | 144×144 |
| Key height | `h-key` | 58px |
| Button height | `min-h-12` | 48px tap target |

### Ready-made pieces in `src/components/ui.tsx`
Use these instead of repeating the classes:

| Piece | What it is |
|---|---|
| `ScreenHeader` | The one screen title (serif, `text-display`) plus a `text-muted` subtitle |
| `SectionHeading` | A serif `text-section` heading above a list, card or picker |
| `INK_EDGE` | The 2px ink outline |
| `CARD` | A card: `rounded-card bg-panel shadow-stamp-lg` + `INK_EDGE` (mode cards, stats card) |
| `Button` / `LinkButton` | Stamped buttons (`BUTTON_BASE`): `primary` = `bg-accent text-on-accent`, `secondary` = `bg-panel`. Focus ring, hover, press and a faded disabled state built in |
| `CHOICE_KEY` + `CHOICE_KEY_STATE` | A small stamped key picked from a set (the mode keys). `idle` = `bg-panel`, `selected` = emerald (the lobby). `action` = emerald from the start, for keys that act when tapped (solo) |
| `LIST_CARD` | A list in a stamped card (`shadow-stamp`) with thin `divide-line` rows (high scores, players, standings) |
| `INPUT_BASE` + `INPUT_BORDER` | A paper text box with an ink outline and stamp; the stamp turns emerald while focused, red after a wrong try |
| `STICKER` | A small emerald label with an ink outline (`rounded-key bg-accent text-on-accent`): "Host" (tilted `-rotate-3`), "New high score! #2" (tilted, with a stamp) |
| `QUIET_BUTTON` | Back / Exit / "Not now": a 44px pill with no fill; an ink outline appears on hover |
| `OUTLINE_BUTTON` | Skip (Zen, Sprint, the daily): the same 44px pill with its ink outline always shown, so it's easy to spot mid-game; hover / press tint it `bg-surface-muted` |
| `ICON_BUTTON` + `NAV_LABEL` | The top bar's stats and light/dark buttons: an ink ring on hover. Round 44px icons on phones; from `md:` up a pill with a word beside the icon (`NAV_LABEL`: Atkinson `text-base font-bold`, hidden below `md:`) |
| `StatCard` + `StatCell` | A stamped card split into cells: a small label over a serif number (`word` keeps a word in Atkinson); `accent` makes a cell emerald |
| `ModeCard` + `ModeIcon` | A mode's card: `CARD`, serif name, optional icon in a stamped emerald circle, optional hint, its keys, and bests under them |
| `BackLink` / `BackButton` | `QUIET_BUTTON` with a drawn arrow |

Two more pieces live in their own files:

| Piece | What it is |
|---|---|
| `Dialog` (`Dialog.tsx`) | A small pop-up card: the native `<dialog>` with `showModal()`, styled as `CARD`, `max-w-xs` (16px from the edges on a phone), `p-5` inside, over a `bg-black/60` backdrop. Controlled (`open` / `onClose`); Esc and a tap on the backdrop close it. Its own file because it needs hooks, and `ui.tsx` is also used by server-rendered pages |
| `RuleIcon` / `RatingKey` (`RuleParts.tsx`) | A rule's small emerald drawn icon, and the squares key (🟩 beat the average · 🟨 nearly there · ⬜ any other word). Shared by `DailyRulesDialog` and the home page's "Ways to play", so they never explain the squares differently |
| `RatingSquare` / `RatingRow` (`RatingSquare.tsx`) | The Daily Weld's rating squares, drawn instead of emoji (emoji differ per phone, and ⬛ would flip meaning in dark mode): perfect `bg-accent`, close `bg-near`, valid `bg-paper`, all with `INK_EDGE`; missed is an empty sunken `bg-surface-muted` with a `border-line` edge. `RatingRow` reads them out as words. The emoji are only used in the share text |

### Game pieces
| Piece | Look |
|---|---|
| `LetterTile` (`LetterPair.tsx`) | Paper tile, `INK_EDGE`, `rounded-key`, stamp shadow. While playing it **fills emerald** (`text-on-accent`) and pops to `scale-105` (with the `ease-snap` overshoot) once the typed word matches that end (`matchedEnds` in `lib/game/display.ts`); its caption turns `text-accent-text` too. Start and end share one emerald, like the wordmark's W and d. Plain = paper (room code, daily lists) |
| `WeldSymbol` / `WeldWordmark` (`WeldLogo.tsx`) | The logo as inline SVG: ink parts `fill-foreground`, tile faces `fill-paper`, W and d `fill-accent`, so it follows the theme. Shapes come from `logoArt.ts`, generated by `branding/make_kit.py` (never edit by hand). Symbol on the home page (`w-48`), wordmark in the top bar. Logo rules: `branding/kit/GUIDELINES.md` |
| `CountdownBar` | A `h-4` paper track with `INK_EDGE` and `shadow-stamp-sm`; emerald fill, red in the last 30% |
| `StartCountdown` | The "3 · 2 · 1": each number in a round emerald badge (`size-countdown`, `INK_EDGE`, `shadow-stamp-lg`) that springs in from 1.6× with a −14° twist (a plain swap with reduce motion). Nothing else on screen; the answer box waits hidden and locked |
| `ScoreCounter` | Serif points (`text-5xl`), a floating emerald "+N" after each word |
| `Lives` | Survival's hearts, top right of the playing screen (small in the opponents strip): full = solid `text-foreground`, lost = `text-muted` outline that pops (scale 1.5 → 1) as it empties. Never red. Losing a life also shakes the answer box and says why under it ("Time's up! Last life.") |
| Opponent chips | `rounded-full bg-panel shadow-stamp-sm` + `INK_EDGE` |
| Classic stopwatch | Time on this word in `text-2xl font-bold` (Atkinson, steady digits) with a `text-accent-text` stopwatch icon |
| High score board | `LIST_CARD`; the new row gets `bg-accent/15` and a `border-l-4 border-l-accent` bar |
| QR code | Black on white (cameras need it), in a white `rounded-card` frame with `INK_EDGE` and `shadow-stamp-lg` |

### Stats page (`/stats`)
- **Tabs** (`StatsScreen`): one stamped row (`rounded-button bg-panel shadow-stamp` + `INK_EDGE`), tabs sized to their labels (`flex-auto`), thin `border-line` between them; the selected tab is `bg-foreground text-background`. Arrow keys / Home / End move between tabs.
- **Card** (`StatsCard`): `CARD`, serif title, a 6-column grid (three numbers, then two), serif `text-headline` numbers over `text-xs text-muted` labels; "Words per game" bars on `bg-surface-muted` (`rounded-key`, `min-w-7`), the last game's row `bg-accent text-on-accent ring-1 ring-foreground`; a `border-t border-line` divider, then a full-width Play button.
- **Daily tab** (`DailyStatsCard`, last tab): the same card layout with Played · Current streak · Best streak, then Perfect days · Best score, and a "Perfect welds per day" chart (rows 7 down to 0, the latest day highlighted); its button is "Play today's" (→ `/daily`).

### Daily Weld (`/daily`)
- **Home card** (`DailyCard`, inside `HomeNav`): a `CARD` above Play classic, serif title "Daily Weld #42". Not played: a tilted `STICKER` "Today", one line of copy and an emerald "Play daily challenge". Played: points, a small `RatingRow` with your board place ("#42 of 1,203", `text-sm text-muted`, right-aligned; left out when you're not on the board or it can't be reached), "Next Weld in 05:12:09" and a secondary "See today's result". **One emerald button at the top of the home page:** the daily's before you've played today, Play classic's after. (The closing block far below has its own emerald "Play the Daily Weld"; the two are never on screen together.)
- **Home, below the fold** (`HomeSections`, `SiteFooter`): only seen when you scroll; the top still fits the screen. In order:
  - **"Ways to play":** a `SectionHeading`-style serif heading over a `LIST_CARD` with four rows (Solo, Timed, The Daily Weld with the `RatingKey`, With friends). Each row has a `RuleIcon` and a bold lead, in `text-sm`.
  - **"Questions":** a `LIST_CARD` of native `<details>` rows. The summary is `font-semibold`, tinted `bg-surface-muted` on hover, with an emerald "+" that turns 45° into "×" when open; the answer is `text-sm`.
  - **The closing block,** centred: a serif "A new Weld every day.", one `text-muted` line, an emerald "Play the Daily Weld", then "Enjoying Weld? Send it to a friend." and a secondary "Share Weld" (`ShareGameButton`).
  - **The footer** (`AppShell`'s `footer` slot): full width with a 2px ink line on top, mirroring the top bar. It has a short description, links separated by "·" (bold, underline on hover; the last is Privacy), word-list credits in `text-xs text-muted`, and "Made by JP".
- **Rules pop-up** (`DailyRulesDialog`): `Dialog` with a `text-section` serif title, a tilted "Today" sticker, four short rules (a fifth on archive puzzles) each led by a 20px `text-accent-text` line icon, the three rating squares as a key, then a primary **Start** and a quiet **Not now** (or just **Got it** when reopened from "How it works"). With no saved nickname, an optional "Your name on the board" `INPUT_BASE` field sits above Start ("(optional)" in `text-muted`); a name the board would refuse turns it `danger` with one `text-danger` line and doesn't start.
- **Playing** (`DailyPlayingScreen`): the same layout as `PlayingScreen`. On top, seven 12px progress squares (done = ink fill, current = emerald outline, to come = `border-line`) and an outlined "Skip · 1" (`OUTLINE_BUTTON`). No target is shown while playing (it's hidden until the results; nothing hints at it). One `CountdownBar` for the whole run, with whole seconds.
- **Results** (`DailyResults`): hero points (`text-8xl`), "points · 3 of 7 perfect", a large `RatingRow`, the streak line, then the buttons straight away (no scrolling): primary **Share result** (shows "Copied!"), secondary **Practice**, "Next Weld in" over a serif `text-headline` clock, and quiet **How it works** | **Past puzzles** side by side (`QUIET_BUTTON`s with a thin `bg-line` bar between; just How it works on puzzle #1), then **Today's board** (below). Then a `LIST_CARD`: mini tiles, the word (Atkinson; "skipped" / "not reached" in `text-muted`), "9 · avg 8" (your word's length, then the pair's average in `text-muted`, from `shownAverage`: where the hidden average is revealed; beat it for 🟩) and a `RatingSquare` per pair. Each word gets a small `text-xs text-muted` line under it: how long that pair took ("12s", from the run's `times` via `pairSeconds`; none for pairs not reached or results saved before times were kept).
- **Today's board** (`DailyBoard`): a `SectionHeading` "Today's board" with "1,203 players" on the right, then "You're #42 of 1,203" (`text-sm font-semibold`) or a quiet `text-muted` line saying why you're not on it. A `LIST_CARD` `<ol>` of the top 10: rank, name (Atkinson, truncates with "…"; "Anonymous" in `text-muted`; a "(you)" that never truncates), an `xs` `RatingRow` and points. Your row is highlighted like the high score board (`bg-accent/15`, `border-l-4 border-l-accent`, `aria-current`); outside the top 10, a "…" row then yours. No name yet: "Add your name to the board", an `INPUT_BASE` field and a primary **Add**, right under "You're #42 of 1,203" and above the list (so it's seen without scrolling); a refused name turns the field `danger` with one line of `text-danger`. Loading / unreachable is a single `text-muted` line; the rest of the screen never waits for the board.
- **Yesterday's best welds** (`YesterdayWelds`): a `SectionHeading` with the puzzle number on the right, and a `LIST_CARD` with mini tiles, the best word in bold and "You: …" in `text-muted`.

### Layout
- **Phones and short screens:** the `compact:` variant (touch phones up to 767px wide, or any window under 720px tall). While you type, the phone keyboard covers the bottom half, so the playing screen moves to the top and tightens: hero tiles drop to `size-tile` (and a smaller stamp), gaps shrink, the "Points" label hides and the top bar gets smaller.
- **The page never scrolls.** `AppShell`'s outer box is exactly the visible height (`h-[var(--vvh,100dvh)]`, `overflow-hidden`), kept in step with the phone keyboard by `useVisualViewportHeight`. The top bar is `shrink-0`; `<main>` scrolls inside itself if a screen is taller (long game-over screens, the waiting room), so the bar stays put.
- **Top bar:** `h-16`, in the same column as the screen (`max-w-xl px-6`): the logo's wordmark "Weld" on the left (`WeldWordmark`: Fraunces Black, drawn as shapes, coloured by the theme, **W** and **d** in emerald), a stats icon and the sun/moon switch on the right (`ICON_BUTTON`s; from `md:` up with the words "Stats" and "Dark mode" / "Light mode" beside them, the last word ending at the line's edge). A 2px ink line under it (`border-b-2 border-foreground`): edge to edge on phones, and from `md:` up only as wide as the column's content, so it lines up with the cards. Sticky: the screen scrolls under it.
- One centred column below it. `max-w-sm` for text and cards, `max-w-xs` for buttons, lists and dialogs. (`max-w-modal`, 520px, is a spare for a bigger dialog.)
- Text boxes stay at 16px or bigger, or iPhones zoom in when you tap them.
- **Waiting room:** the QR code is the hero; the typed code (paper tiles) and copy-link button sit in a native `<details>`. The host sees the same Survival / Sprint cards as solo (`ModePicker` with `selected`): paper keys, the chosen one emerald.
- Check every screen at phone width (~390px), in light and dark mode.

### Motion
Animations use `motion/react` or CSS transitions. They are skipped (or reduced to a plain swap) when the player turns on "reduce motion".

| Event | Value | Where |
|---|---|---|
| Button / key press | 2px slide into the shadow, `duration-100 ease-snap` | `BUTTON_BASE`, `CHOICE_KEY` |
| Tile matched | Emerald fill + `scale-105`, `duration-200 ease-snap` | `LetterTile` |
| Countdown number | Spring (`stiffness: 420, damping: 22`), from 1.6× and −14° | `StartCountdown` |
| New best / high score | Spring (`stiffness: 400, damping: 15`); the sticker lands with a twist to −3° | `GameOver` |
| Dialog opens | Scale 0.95 → 1 and fade, `200ms ease-snap`; the backdrop fades in. Reduce motion: fade only | `.dialog-pop` in `globals.css` |
| Wrong answer | Horizontal shake | `SHAKE_X` / `SHAKE_DURATION` in `src/components/shake.ts` |
| CSS transitions | `ease-snap` + `duration-150` | Hovers and small changes |

The feel: quick, crisp, a little bounce at the end, like a rubber stamp. Never floaty or slow.
