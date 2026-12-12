"use client";
// =============================================================================
// DailyRulesDialog — the small square pop-up with the Daily Weld's rules.
//
// It opens when you tap "Play daily challenge" (or arrive on /daily) before
// today's official run, so you know the rules and limits BEFORE the clock
// starts:
//
//   Daily Weld #42  [Today]
//   ▤ 7 pairs. Type a word that starts and ends with the given letters.
//   ■ Longer words score more points.
//       🟩 beat the average · 🟨 nearly there · ⬜ any other word
//   ★ Beat the average. Each pair has a hidden one.
//   ◷ 2 minutes for all 7, plus 1 skip.
//   Your name on the board (optional)       <- only with askName
//   [ Nickname            ]
//   [ Start ]   Not now
//
// WHY so short: it's read just before the clock starts, so only what you
// need to play. The finer points (points per letter, perfect days, the
// board) are in the home page's Questions and on the results screen.
//
// With `onStart` it shows Start (begins the 3 · 2 · 1) and Not now. Without
// it (the "How it works" link after you've played) it just has "Got it".
// With `askName` (a player with no saved nickname, before today's run) it
// also asks for a name for the global board, so a first-timer's result goes
// on it with their name instead of "Anonymous". Blank is fine. The name is
// checked with the board's own filter (isAllowedName) before the run starts,
// so a refused name is caught here, not after the run.
// With `archive` (a past puzzle on /daily/archive/N) the sticker says
// "Archive" and a fifth rule says archive games never count (not obvious
// on a past puzzle, so it's the one extra line).
// The numbers come from config.ts, so the text never goes out of date. The
// icons and the squares key come from RuleParts, shared with the home page's
// "Ways to play", so the two always explain the squares the same way.
// =============================================================================

import { type FormEvent, useState } from "react";
import { DAILY_SECONDS, DAILY_SKIPS, DAILY_TIER_PLAN } from "@/lib/game/config";
import { NICKNAME_MAX_LENGTH } from "@/lib/multiplayer/config";
import { isAllowedName } from "@/lib/multiplayer/dailyBoard";
import { cleanNickname } from "@/lib/multiplayer/room";
import { Dialog } from "./Dialog";
import { RatingKey, RuleIcon } from "./RuleParts";
import { Button, INPUT_BASE, INPUT_BORDER, QUIET_BUTTON, STICKER } from "./ui";

export interface DailyRulesDialogProps {
  open: boolean;
  number: number; // the puzzle number, for the title
  onClose: () => void;
  // Start pressed. `name`: what was typed in the name field (cleaned and
  // allowed), or null if it was left blank or not shown.
  onStart?: (name: string | null) => void; // left out = just reading the rules again ("Got it")
  archive?: boolean; // a past puzzle from the archive (never counts)
  askName?: boolean; // also ask for a name for today's board (no nickname saved yet)
}

const minutes = DAILY_SECONDS / 60;
const pairs = DAILY_TIER_PLAN.length;

/** Start and Not now, with (askName) the optional name field above them. */
function StartForm({
  askName,
  onStart,
  onClose,
}: {
  askName: boolean;
  onStart: (name: string | null) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [rejected, setRejected] = useState(false);

  function handleSubmit(event: FormEvent) {
    event.preventDefault(); // stay on this page
    const clean = askName ? cleanNickname(name) : "";
    // The board would refuse it: say so now, while it's easy to change.
    if (clean && !isAllowedName(clean)) {
      setRejected(true);
      return;
    }
    onStart(clean || null);
  }

  return (
    // A form, so Enter in the name field starts too.
    <form onSubmit={handleSubmit} className="flex flex-col items-center gap-2">
      {askName && (
        <div className="mb-2 flex w-full flex-col gap-2 text-left">
          <label htmlFor="rules-name" className="text-sm font-semibold">
            Your name on the board <span className="font-normal text-muted">(optional)</span>
          </label>
          <input
            id="rules-name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setRejected(false);
            }}
            maxLength={NICKNAME_MAX_LENGTH}
            placeholder="Nickname"
            autoComplete="nickname"
            aria-invalid={rejected || undefined}
            aria-describedby={rejected ? "rules-name-problem" : undefined}
            className={`${INPUT_BASE} ${rejected ? INPUT_BORDER.invalid : INPUT_BORDER.normal} text-left`}
          />
          {rejected && (
            <p id="rules-name-problem" role="status" className="text-sm text-danger">
              That name isn&apos;t allowed on the board. Try another.
            </p>
          )}
        </div>
      )}
      {/* autoFocus: Enter or Space starts straight away (and on phones the
          keyboard only comes up if you tap the name field). */}
      <Button type="submit" className="w-full" autoFocus>
        Start
      </Button>
      <button type="button" className={QUIET_BUTTON} onClick={onClose}>
        Not now
      </button>
    </form>
  );
}

export function DailyRulesDialog({
  open,
  number,
  onClose,
  onStart,
  archive = false,
  askName = false,
}: DailyRulesDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} labelledBy="daily-rules-title">
      <header className="flex items-center justify-between gap-3">
        <h2 id="daily-rules-title" className="font-display text-section">
          Daily Weld #{number}
        </h2>
        <span className={`${STICKER} rotate-3 text-sm`}>{archive ? "Archive" : "Today"}</span>
      </header>

      <ul className="flex flex-col gap-3.5 text-left text-sm">
        <li className="flex gap-3">
          {/* Steps going up: the pairs, one after another. */}
          <RuleIcon>
            <path d="M3 20h4v-5h4v-5h4V5h6" />
          </RuleIcon>
          <span>
            <strong>{pairs} pairs.</strong> Type a word that starts and ends with the given letters.
          </span>
        </li>
        <li className="flex gap-3">
          {/* A ruler: length. */}
          <RuleIcon>
            <path d="M3 8h18v8H3zM7 8v3M11 8v4M15 8v3M19 8v4" />
          </RuleIcon>
          <span className="flex flex-col gap-1.5">
            <strong>Longer words score more points.</strong>
            {/* The squares, drawn the same as on the results screen. */}
            <RatingKey />
          </span>
        </li>
        <li className="flex gap-3">
          {/* A star: your goal. */}
          <RuleIcon>
            <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />
          </RuleIcon>
          <span>
            <strong>Beat the average.</strong> Each pair has an average word length revealed in the end.
          </span>
        </li>
        <li className="flex gap-3">
          {/* A stopwatch. */}
          <RuleIcon>
            <path d="M10 2h4M12 14l3-3" />
            <circle cx="12" cy="14" r="8" />
          </RuleIcon>
          <span>
            <strong>
              {minutes} minutes for all {pairs},
            </strong>{" "}
            plus {DAILY_SKIPS} skip.
          </span>
        </li>
        {archive && (
          <li className="flex gap-3">
            {/* An archive box: a past puzzle. */}
            <RuleIcon>
              <rect x="3" y="4" width="18" height="5" rx="1" />
              <path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4" />
            </RuleIcon>
            <span>
              <strong>Archive games don&apos;t count</strong> for the board or your streak. Your best score for this
              puzzle is kept on this device.
            </span>
          </li>
        )}
      </ul>

      {onStart ? (
        <StartForm askName={askName && !archive} onStart={onStart} onClose={onClose} />
      ) : (
        <Button className="w-full" onClick={onClose} autoFocus>
          Got it
        </Button>
      )}
    </Dialog>
  );
}
