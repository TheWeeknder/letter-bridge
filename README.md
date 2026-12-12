# Weld

A fast word game. You get a **start letter** and an **end letter**, and you have to type a real word that bridges them before the timer runs out.

```
   A   …   e        ->   "astute" ✓   "able" ✓   "aeioue" ✗ (not a word)
```

Every correct word scores **one point per letter** ("soaps" = 5, "superheroes" = 11) and brings a new pair of letters, so longer words are worth more. There are two modes: **Survival** (a timer per word, and 2 lives) and **Sprint** (1 minute, as many words as you can). Every day there's also the **Daily Weld**: the same 7 pairs for everyone, one word each, chasing the longest word for every pair. The game works in any modern browser and can be installed on a phone like an app.

## How to play

The landing page has the **Daily Weld** card (see [below](#the-daily-weld)) and two buttons: **Play classic** and **Play with friends** (live rooms). Scrolling down shows a short **Ways to play** (Classic, Timed, the Daily Weld, With friends), four tap-to-open **Questions**, a closing "A new Weld every day" with **Play the Daily Weld** and **Share Weld** (sends a friend the link), and a footer with links (including a short **Privacy** page, `/privacy`) and the word-list credits.

1. Choose **Play classic**, then pick **Classic** (no timer) or **Timed**, which opens the two timed modes, **Survival** and **Sprint** (see below).
2. A quick **3 · 2 · 1** countdown gives you a moment to get ready (in multiplayer everyone's ends at the same moment). The letters and the clock appear when it's over.
3. Type a word that **starts** with the first letter and **ends** with the second, then press Enter.

On phones the game sits near the top of the screen while you play, so the letters and the timer stay visible above the phone's keyboard.

**Survival (Streak): seconds per word (10, 5 or 3), and 2 lives** (the hearts at the top). Every word gets a fresh timer. Keep going as long as you can. You lose a life when:
- the word isn't in the dictionary or has the wrong first or last letter, or
- the timer runs out.

Losing a life gives you new letters with a fresh timer, and the box says what went wrong ("Time's up! Last life."). Your words and points so far are kept. Losing the last life ends the game. (Survival bests from before lives were cleared, since they aren't comparable.)

If you type a word that's **too short** (under 3 letters) or one you **already used** in this game, you don't lose a life. The box shakes and you can try again, but the clock keeps running.

**Sprint: 1 minute.** One clock for the whole game: find as many words as you can before it runs out. (Sprints used to last 30 seconds; Sprint bests from then were cleared, since they aren't comparable.) Mistakes never end a sprint. A wrong letter, a word that isn't in the dictionary, a too-short or a repeated word only shakes the box and tells you why. You stay on the same letters until you find a word, so a mistake just costs time. Stuck? In solo, **Skip** gives you new letters; the "Time's up!" screen shows how many pairs you skipped.

**Classic: no timer (solo only).** Take as long as you like. Instead of a countdown, a timer counts **up** to show how long the current word is taking. Mistakes only shake the box. **Skip** gives you new letters (no points), and **Exit** ends the session with a short summary: your points, words found, longest word, your average time per word, and the total time you played. Classic has no high scores, since there's no clock to compare against. (In the code this mode is called "zen".)

When a timed game ends you see your points, how many words you found and your longest one, plus a couple of words that would have worked. Your top 5 scores (by points) for each timed mode, with the words you used, are saved in your browser as high scores.

**Your stats.** The chart icon in the top bar (or "See your stats" after a game) opens **/stats**: games played, your current and best **day streak** (days in a row with at least one solo game), pairs skipped, most words in a game, and a "Words per game" bar chart, with tabs for All, Classic, 10s, 5s, 3s and Sprint. It counts solo games only and lives in your browser, like the high scores. The last tab, **Daily**, has the Daily Weld's own numbers (see below); daily runs don't count in "All".

### The Daily Weld

One puzzle a day (**/daily**), the same for everyone: the pairs come from the date, so every player on every device gets the same ones. It changes at midnight on your device. Puzzle #1 was on 10 December 2026.

- **7 pairs, easy → hard.** Type **one** word for each pair. Longer words score more (one point per letter, as everywhere).
- **Each pair has a hidden average:** the average length of its common words, rounded and capped at 9 letters (names like "slovenia" don't count towards it, though you can still type them). To get a 🟩 you have to **beat** it: the pair's target is the average + 1. Every day mixes short and long pairs: at least one averages 5 letters or fewer and one 8 or more. Some days lean long (three long pairs), others quick (three short ones). The average stays hidden while you play; the results screen reveals it next to your word ("9 · avg 8"). Each pair is rated with a square:
  - 🟩 beat the average (a "perfect weld")
  - 🟨 at least 70% of the target
  - ⬜ any other valid word (it still scores)
  - ⬛ skipped, or not reached in time
- **2 minutes for all 7**, plus **1 skip** (a skipped pair scores 0). Mistakes never end the run; the box shakes and you try again, but the clock keeps running.
- **Only your first run of the day counts.** Before it starts, a small pop-up shows the rules, and **Start** begins the 3 · 2 · 1. That first result is saved: it decides your **day streak** and your share card.
- **After it:**
  - **Share result** copies a spoiler-free card (no letters or words), or opens the share sheet on a phone:
    ```
    Weld #42 · 58 pts
    🟩🟨🟩⬜🟩🟨🟩
    https://…/daily
    ```
  - **Practice** replays the same pairs as often as you like. Only your best practice score is kept, and it never changes your result or streak.
  - a countdown to the next puzzle, and **How it works** to see the rules again
  - **Today's board:** the day's global top 10 (name, squares, points) and your own place, e.g. "You're #42 of 1,203" (your row is highlighted; outside the top 10 it's shown after a "…"). Each pair of your result also shows how many seconds it took ("12s"). See [The global board](#the-global-board).
- **The next day**, "Yesterday's best welds" shows the longest word for each of yesterday's pairs, next to what you typed.
- The **Daily** tab on the Stats page shows days played, your current and best day streak, perfect days (all 7 🟩), your best score and how many 🟩 each day got.
- Once you've played, the home page's daily card also shows your place on the board ("#42 of 1,203").

#### The global board

One board per day, kept on the room server (the same Cloudflare server as multiplayer rooms) and deleted 3 days after its day. Only official runs go on it; practice never does.

- **Your name** is your multiplayer nickname. No nickname yet? You show as "Anonymous", with a box to add a name. Names go through a simple bad-word filter (it also catches "sh1t"-style spellings); a refused name can be replaced.
- **What the server checks**, so scores can't simply be made up:
  - **Start** tells the server the run has begun (during the 3 · 2 · 1, so you never wait). Each device gets one official start per day; starting again keeps the first start time, so reloading doesn't buy extra time.
  - The words must arrive within the 2 minutes (plus the 3 · 2 · 1 and a few seconds' grace for slow connections).
  - The server works out the day's pairs itself and re-checks every word: right letters, in the dictionary, no repeats, at most 1 skip. It then calculates the points and squares; anything the browser claims is ignored.
  - At most 20 starts per internet address per day, against someone flooding the board.
- **Ties** share a place (two players on 58 points are both #3); the one who finished first is listed first.
- **Offline?** If the server can't be reached when you press Start, the run still counts on your device (result, streak, share card), but it isn't on the board, and a line under the board says why. If the server is down when you look, the board shows "The global board isn't available right now" and everything else works as usual.
- **The honest limit:** the pairs come from the date, worked out in the browser, so someone who digs through the code could find them before pressing Start. The checks stop faked scores, invalid words and slow runs, not that.

### Playing with friends

Choose **Play with friends**, then **Create a room**, and share the room with up to 5 friends. The easiest way is the **QR code** at the top of the waiting room: they scan it with their phone camera and pick a nickname. Under **Other ways to join** are the 5-letter code (friends choose **Play with friends** and type it under **Have a code?**) and **Copy invite link**. The first player in the room is the host: they choose the mode (Survival 10s/5s/3s or the 1-minute Sprint) and press **Start game**.

Everyone then gets the **same letter pairs in the same order** and plays their own game, with the others' scores shown live above the letters.
- **Survival (Streak):** each player has their own timer and 2 lives (everyone's hearts show above the letters). A wrong word or running out of time costs a life and gives you new letters; losing the last one knocks you out. Too-short or repeated words are only warnings. When everyone is out, the **most points wins** (on equal points, whoever lasted longer).
- **Sprint:** one 1-minute clock for everyone, and mistakes only warn. When time is up, **the most points wins**. Equal points share the place ("It's a tie!"). Because longer words score more, finding the same number of words is rarely a tie.

The host can then press **Play again** to go straight into the next 3 · 2 · 1 with the same mode, or **Back to waiting room** to change the mode or let more friends join. Anyone can **Leave room** to go home.

Answers are checked twice: instantly in your browser, and again by the room server with the same rules and dictionary. The server's verdict is final, so editing the page can't fake a score.

## Running it

**You need:** [Node.js](https://nodejs.org) 20.9 or newer (`node --version` to check).

```bash
npm install      # once, to download the packages
npm run dev      # start the game at http://localhost:3000
```

### All commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the game locally, reloading on every code change |
| `npm test` | Run all unit tests once (`npm run test:watch` re-runs them on every save) |
| `npm run lint` | Check the code style with ESLint |
| `npm run build` | Make the optimized production version (also checks types) |
| `npm start` | Serve that production version (run `build` first) |
| `npm run stats` | Print word-list numbers: dictionary size, letter pairs, and so on |
| `npm run dict:fetch` | Re-download the SCOWL word additions (see [The dictionary](#the-dictionary)) |
| `npm run clean` | Delete the `.next` build cache. Use it if `npm run dev` shows strange "module not found" errors. |
| `npm run party:dev` | Start the multiplayer room server locally on port 8787 (run it next to `npm run dev`) |
| `npm run dev:lan` / `npm run party:dev:lan` | The same two servers, reachable from phones on your Wi-Fi (see [Playing on a phone](#playing-on-a-phone)) |
| `npm run party:check` | Type-check the room server |
| `npm run typecheck` | Type-check everything: the app and the room server (also regenerates route types, so it works right after a fresh clone or pull) |
| `npm run party:types` | Regenerate the room server's Cloudflare types (after changing `wrangler.jsonc`) |
| `npm run party:deploy` | Deploy the room server to Cloudflare (needs your own Cloudflare account) |

### Running multiplayer locally

Multiplayer rooms run on a small separate server, so you need **two terminals**:

```bash
npm run dev         # the game, at http://localhost:3000
npm run party:dev   # the room server, at localhost:8787
```

Open two browser windows (one of them private/incognito, so each gets its own nickname), create a room in one and join it from the other. No Cloudflare account is needed for local play.

### Putting multiplayer online

The game itself goes on Vercel (see [Playing on a phone](#playing-on-a-phone)); the room server goes on Cloudflare. Both have free tiers that are plenty for this.

1. **Deploy the room server:** run `npm run party:deploy`. The first time, it opens a browser to log in to (or create) a free Cloudflare account. When it finishes it prints the address, e.g. `https://letter-bridge-rooms.<you>.workers.dev`.
2. **Point the game at it:** in your Vercel project, go to **Settings → Environment Variables** and add `NEXT_PUBLIC_PARTY_HOST` = that address **without** `https://` (e.g. `letter-bridge-rooms.<you>.workers.dev`). See [.env.example](.env.example).
3. **Redeploy** the game on Vercel (the variable is baked in at build time).

Rooms (and the Daily Weld's global board, which lives on the same server) then work from anywhere, over a secure connection, and the waiting room's QR code points at your real site. Run `npm run party:deploy` again whenever you change the room server (`party/`, `src/lib/`, or the word lists in `data/`): the board re-checks daily runs with the same rules and lists as the site, so the two must match.

**Visitor stats (optional):** add the site in Cloudflare → **Web Analytics** (manual / JS snippet setup), copy the snippet's token, and set `NEXT_PUBLIC_CF_BEACON_TOKEN` in Vercel for **Production** only, then redeploy. No cookies, so no consent banner. Unset means analytics is off.

### When connections drop

- **Reload or lose signal briefly:** you're put back in your seat automatically (a small "Reconnecting…" banner shows meanwhile), even mid-game with your score and current letters. In Streak your round clock restarts when you're back; if you're away longer than the round's time, you're out as if time ran out. In Sprint the clock is shared and keeps running while you're away, so you come back to the time that's really left.
- **Seats are kept for 20 seconds.** In the waiting room or on the results screen, a seat that stays empty longer is freed. **Leave room** frees it immediately.
- **The host can remove players** from the waiting room (the **Remove** link next to their name).
- **Arriving late:** if the room is full or a game is already running, you watch the live standings instead, and get a seat automatically when the host starts the next game.

## Playing on a phone

- **Quick test on your Wi-Fi:**
  1. Run `npm run dev:lan` (and `npm run party:dev:lan` for multiplayer). These are like `dev` / `party:dev`, but reachable from other devices on your network.
  2. Find your computer's local IP address (`ipconfig` on Windows, `ifconfig` on Mac/Linux).
  3. Open `http://<that-ip>:3000` on the phone, or on the computer: then a room's **QR code** points phones at the right address and they can just scan it.

  Phones are allowed in for `192.168.x.x` and `10.x.x.x` addresses (see `allowedDevOrigins` in `next.config.ts`). If your network uses another range, add it there. Windows may ask to let Node.js through the firewall the first time: allow it on private networks.
- **Install it as an app:** phones only offer *Add to Home Screen / Install* on **HTTPS** sites. The easiest way is a free [Vercel](https://vercel.com) deploy:
  1. Sign in to Vercel with GitHub and choose **Add New → Project**.
  2. Import this repository and keep the default settings (Vercel detects Next.js).
  3. Open the `https://….vercel.app` link on your phone, then tap **Install** (Android/Chrome) or **Share → Add to Home Screen** (iPhone/Safari).

  After that, every push to `main` redeploys automatically.

The game needs an internet connection to load the first time. Offline play (a service worker) is a possible future improvement.

## The dictionary

Answers are checked against about 243k words in [data/dictionary.txt](data/dictionary.txt). That file is **built** by `npm run dict:build` from five source lists in [data/sources/](data/sources/):
- `enable1.txt`: the main list
- `scowl-additions.txt`: newer and rarer words like "selfie" and "revocably" (SCOWL size 80)
- `proper-nouns.txt`: everyday capitalised words the big lists skip, like "april", "monday", "canada", "french", "texas" and "london" (months, days, holidays, countries, nationalities, languages, states and big cities; no first names or brands)
- `extra-words.txt`: words you add by hand, like "nile"
- `wiktionary-additions.txt`: about 35k slang and newer words from Wiktionary, like "jit" and "rizz", filtered to words people actually use (`npm run dict:fetch-wiktionary`)

The pipeline: **sources → clean and merge (`dict:build`) → `dictionary.txt` → the game loads it into a lookup set**. Of the dictionary files, only `dictionary.txt` is sent to the browser. The one exception among the sources is `proper-nouns.txt`, which the Daily Weld downloads so names never become a target or a revealed best word (an explicit allow-list in `scripts/copy-data.mjs`). The other sources stay private.

To make a word count, add it to [data/sources/extra-words.txt](data/sources/extra-words.txt) and restart `npm run dev` (it rebuilds the dictionary automatically). To refresh the SCOWL words, run `npm run dict:fetch`, then `npm run dict:build`. For sources, licenses and more maintenance tips, see [data/SOURCES.md](data/SOURCES.md).

The letter pairs come from a separate list of about 10,000 of the most common English words, with swear words removed (`data/common-10k.txt`). A pair is only offered if at least 5 common words fit it **and** the full dictionary accepts at least 40 words for it (about 270 pairs), so every prompt is solvable by a normal person, including the harder ones.

The whole dictionary is downloaded once, and every check happens in your browser. That keeps answers instant, even on the 3-second timer.

## How the code is organized

```
data/                  dictionary.txt (built) + common-10k.txt + SOURCES.md
  sources/             the lists dictionary.txt is built from (not served, except proper-nouns.txt for the daily)
scripts/               helper commands: copy lists to public/, stats, dict:fetch, ...
src/
  lib/game/            THE GAME RULES. Plain TypeScript, no React, no browser.
    config.ts            every tunable number (time limits, sprint length, min word length, ...)
    modes.ts             the two modes (Streak, Sprint) and the rules that differ between them
    scoring.ts           points: one per letter of every accepted word
    stats.ts             the Stats page's totals: games played, day streaks, skips, words-per-game chart
    daily.ts             the Daily Weld's puzzle: the day's 7 pairs, targets, best words, squares, share text
    dailyReducer.ts      one daily run's state machine (7 fixed pairs, one clock, a Skip, mistakes only warn)
    dailyBook.ts         remembering the daily: only the first run counts, best practice, the Daily tab's totals
    wordLists.ts         turn .txt files into a dictionary + letter-pair index
    letterPicker.ts      deal letter pairs from a shuffled deck (no quick repeats)
    validator.ts         accept or reject an answer, and say why
    gameReducer.ts       the game's state machine (setup -> playing -> over)
    random.ts            seeded random numbers: same seed = same letter pairs
    timer.ts             countdown math (and the "05:12:09" until tomorrow's puzzle)
  lib/multiplayer/     ROOM RULES, also plain TypeScript (shared with the room server)
    room.ts              the room's state machine (lobby, answers, timeouts, results, play again)
    protocol.ts          the messages the browser and room server exchange
    dailyBoard.ts        the Daily Weld's global board: starts, re-checking runs, ranks, % perfect, the name filter
  lib/browser/         the browser side: download the word lists (once, cached), localStorage, today's date,
                       where the room server is (partyHost.ts), talking to the daily board (dailyBoardApi.ts)
  lib/node/            read the same lists from disk (for tests and scripts)
  hooks/               React glue: useGame, useDaily, useCountdown, useWordData, useHighScores, useStats, useDailyBook, useDailyBoard, useToday, useRoom
  components/          what you see: letters, timer bar, answer box, game over, the daily, room lobby
  app/                 Next.js pages: / (landing), /solo, /daily, /stats, /friends, /room/<code>; plus icons and manifest
party/                 the room server (Cloudflare Durable Objects via PartyServer): one per room code
                       (server.ts) and one per day for the daily board (dailyBoard.ts)
tests/                 Vitest unit tests (lib/game and lib/multiplayer)
```

The most important design choice is that **the rules in `src/lib/game` know nothing about React or the browser**. Two things follow from that:
- They can be tested with plain function calls.
- They run on the room server unchanged: `party/server.ts` imports the same `lib/game` and `lib/multiplayer` code the browser uses.

## Tech stack

| Part | What we use | Notes |
|---|---|---|
| Framework | [Next.js](https://nextjs.org) 16 (App Router), [React](https://react.dev) 19, TypeScript | The whole site, solo and multiplayer screens |
| Styling | [Tailwind CSS](https://tailwindcss.com) v4 | Colours, sizes and fonts are design tokens in `src/app/globals.css` (see [DESIGN.md](DESIGN.md)), with light and dark mode (it follows your device until you pick one with the sun/moon switch in the top bar) |
| Animation | [Motion](https://motion.dev) | The 3 · 2 · 1 countdown, score pop, timer bar and the "wrong word" shake. Respects "reduce motion" |
| Fonts | [Atkinson Hyperlegible Next](https://www.brailleinstitute.org/freefont/) and [Shippori Mincho](https://fonts.google.com/specimen/Shippori+Mincho), via `next/font` | Atkinson for text and letters, so a capital "I" and a lowercase "l" never look alike. Shippori Mincho (a serif) for headings and big numbers |
| Multiplayer | [PartyServer](https://github.com/cloudflare/partykit/tree/main/packages/partyserver) on Cloudflare Durable Objects, [partysocket](https://github.com/cloudflare/partykit/tree/main/packages/partysocket) in the browser | One small server per room code, over WebSockets. partysocket reconnects by itself when a connection drops. The Daily Weld's board is one more small server per day, reached with plain web requests (`fetch`) |
| QR codes | [qrcode.react](https://github.com/zpao/qrcode.react) | The "scan to join" code in the lobby |
| Word lists | ENABLE, SCOWL and two hand-picked lists | Plain text files, see [The dictionary](#the-dictionary) |
| Testing and checks | [Vitest](https://vitest.dev), TypeScript (`tsc`), ESLint | Unit tests cover the game and room rules (`npm test`) |
| Hosting | [Vercel](https://vercel.com) (site) and [Cloudflare Workers](https://workers.cloudflare.com) (room server) | The site deploys on every push to `main`. The room server deploys with `npm run party:deploy` |

There's no database and no accounts. Everything the game needs is static files, lives in memory, or (for the Daily Weld's board only) sits in the board server's own small storage for a few days.

### Caching and storage

- **Pages: prerendered and cached at the edge.** `cacheComponents` is on in `next.config.ts`, so Next.js prerenders each page at build time into a static "shell" (Partial Prerendering) that Vercel serves straight from its CDN. `partialPrefetching` makes links download that shell ahead of time, so moving between screens is instant. Pages you've visited are kept alive (hidden, not thrown away), so going back is instant too.
- **Word lists: downloaded once, kept in memory.** The two lists (`dictionary.txt` and `common-10k.txt`) are static files in `/public/data` (copied from `data/` at build time), served by the CDN. The browser downloads both in parallel the first time they're needed, builds the lookup tables once, and keeps the result in memory (`src/lib/browser/loadWordData.ts`), so every screen shares one copy. The Daily Weld also downloads the small names list (`proper-nouns.txt`), the same way; other screens never ask for it.
- **Fonts: self-hosted.** `next/font` downloads the fonts at build time and serves them from our own site, so there are no requests to Google.
- **Room server: in memory, per room.** Each room's state lives only in its Durable Object's memory while people are in it. Nothing is written to disk; a room disappears once everyone has left. The dictionary (and the names list, for the daily board) is bundled into the server and built once per server (`party/words.ts`).
- **Daily board: saved, per day.** Each day's board is one Durable Object that saves its state in Cloudflare's built-in storage after every change (so it survives restarts), and deletes itself 3 days after its day with an alarm. It stores nicknames, points and squares, a secret per-device token for each run, and a short scrambled (hashed) form of each internet address, used only for the "20 starts a day" limit.
- **On the player's device:**
  - `localStorage` keeps the high score boards, your stats, your Daily Weld results (the last 14 days in full, plus running totals) and your nickname, so they survive closing the browser. The keys start with `letter-bridge:`, the game's old name, so nobody's scores were lost in the rename.
  - `localStorage` also keeps a secret per-device token (`letter-bridge:daily-token`) that proves a daily board run is yours.
  - `sessionStorage` keeps a secret per-tab token that proves a seat is yours when you reconnect to a room.

## License

The code is under the [MIT License](LICENSE). The word lists have their own (free) licenses, listed in [data/SOURCES.md](data/SOURCES.md).
