"use client";
// =============================================================================
// DailyRulesDialog — the small square pop-up with the Daily Weld's rules.
//
// It opens when you tap "Play daily challenge" (or arrive on /daily) before
// today's official run, so you know the rules and limits BEFORE the clock
// starts:
//
//   Daily Weld #42  [Today]
//   ▤ 7 pairs, easy → hard. One word for each, starting and ending with
//     the pair's letters.
//   ■ Longer words score more. Each pair has a HIDDEN average word length:
//     beat it for a perfect weld (🟩), all 7 for a perfect day. Revealed
//     when you're done.
//       🟩 beat the average · 🟨 nearly there · ⬜ any other word
//   ◷ 2 minutes for all 7, plus 1 skip. Skipped / unreached pairs score 0.
//   ★ Only your first run counts for the board, your streak and share card.
//   [ Start ]   Not now
//
// With `onStart` it shows Start (begins the 3 · 2 · 1) and Not now. Without
// it (the "How it works" link after you've played) it just has "Got it".
// The numbers come from config.ts, so the text never goes out of date.
// =============================================================================

import type { ReactNode } from "react";
import { DAILY_SECONDS, DAILY_SKIPS, DAILY_TIER_PLAN } from "@/lib/game/config";
import { Dialog } from "./Dialog";
import { RatingSquare } from "./RatingSquare";
import { Button, QUIET_BUTTON, STICKER } from "./ui";

export interface DailyRulesDialogProps {
  open: boolean;
  number: number; // the puzzle number, for the title
  onClose: () => void;
  onStart?: () => void; // left out = just reading the rules again ("Got it")
}

/** A small drawn icon at the start of a rule (an emoji would look different on every phone). */
function RuleIcon({ children }: { children: ReactNode }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="mt-0.5 shrink-0 text-accent-text"
      aria-hidden
    >
      {children}
    </svg>
  );
}

const minutes = DAILY_SECONDS / 60;
const pairs = DAILY_TIER_PLAN.length;

export function DailyRulesDialog({ open, number, onClose, onStart }: DailyRulesDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} labelledBy="daily-rules-title">
      <header className="flex items-center justify-between gap-3">
        <h2 id="daily-rules-title" className="font-display text-section">
          Daily Weld #{number}
        </h2>
        <span className={`${STICKER} rotate-3 text-sm`}>Today</span>
      </header>

      <ul className="flex flex-col gap-3.5 text-left text-sm">
        <li className="flex gap-3">
          {/* Steps going up: easy to hard. */}
          <RuleIcon>
            <path d="M3 20h4v-5h4v-5h4V5h6" />
          </RuleIcon>
          <span>
            <strong>{pairs} pairs, easy → hard.</strong> Type one word for each: it has to start and end with the
            pair&apos;s letters.
          </span>
        </li>
        <li className="flex gap-3">
          {/* A ruler: length. */}
          <RuleIcon>
            <path d="M3 8h18v8H3zM7 8v3M11 8v4M15 8v3M19 8v4" />
          </RuleIcon>
          <span className="flex flex-col gap-1.5">
            <span>
              <strong>Longer words score more:</strong> a point per letter. Each pair has a hidden average word
              length. Beat it for a perfect weld, and beat all {pairs} for a perfect day. You&apos;ll see the
              averages when you&apos;re done.
            </span>
            {/* The squares, drawn the same as on the results screen. */}
            <span className="flex flex-col gap-1 text-muted">
              <span className="flex items-center gap-2">
                <RatingSquare rating="perfect" /> beat the average
              </span>
              <span className="flex items-center gap-2">
                <RatingSquare rating="close" /> nearly there
              </span>
              <span className="flex items-center gap-2">
                <RatingSquare rating="valid" /> any other word
              </span>
            </span>
          </span>
        </li>
        <li className="flex gap-3">
          <RuleIcon>
            <path d="M10 2h4M12 14l3-3" />
            <circle cx="12" cy="14" r="8" />
          </RuleIcon>
          <span>
            <strong>
              {minutes} minutes for all {pairs},
            </strong>{" "}
            plus {DAILY_SKIPS} skip. Skipped pairs, and any you don&apos;t reach in time, score 0.
          </span>
        </li>
        <li className="flex gap-3">
          {/* A star: the run that counts. */}
          <RuleIcon>
            <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />
          </RuleIcon>
          <span>
            <strong>Only your first run counts</strong> for the board, your streak and your share card. Practise as
            much as you like after.
          </span>
        </li>
      </ul>

      {onStart ? (
        <div className="flex flex-col items-center gap-2">
          {/* autoFocus: Enter or Space starts straight away. */}
          <Button className="w-full" onClick={onStart} autoFocus>
            Start
          </Button>
          <button type="button" className={QUIET_BUTTON} onClick={onClose}>
            Not now
          </button>
        </div>
      ) : (
        <Button className="w-full" onClick={onClose} autoFocus>
          Got it
        </Button>
      )}
    </Dialog>
  );
}
