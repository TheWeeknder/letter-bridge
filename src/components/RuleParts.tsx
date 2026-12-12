// =============================================================================
// RuleParts — small pieces shared by every place that explains the rules:
// the Daily Weld rules pop-up (DailyRulesDialog) and the home page's
// "Ways to play" (HomeSections).
//
//   RuleIcon   a small drawn icon at the start of a rule (an emoji would
//              look different on every phone)
//   RatingKey  what the Daily Weld's squares mean:
//                🟩 beat the average · 🟨 nearly there · ⬜ any other word
//
// WHY one file: the pop-up and the home page must never explain the squares
// differently. Change the wording here and both follow.
//
// No hooks, so it works in plain server-rendered pages too.
// =============================================================================

import type { ReactNode } from "react";
import { RatingSquare } from "./RatingSquare";

/** A small drawn icon at the start of a rule (pass the SVG's paths as children). */
export function RuleIcon({ children }: { children: ReactNode }) {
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

/** The Daily Weld's squares and what each one means, drawn as on the results screen. */
export function RatingKey() {
  return (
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
  );
}
