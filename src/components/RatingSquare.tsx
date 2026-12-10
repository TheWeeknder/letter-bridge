// =============================================================================
// RatingSquare — one small square showing how a Daily Weld pair went.
//
// WHY drawn squares and not the emoji (🟩🟨⬜⬛): every phone draws emoji
// differently (Windows shows ⬜ as lilac), and ⬛ would flip meaning in dark
// mode. On screen we draw them in the game's own stamp style; the emoji are
// only used in the share text, which gets pasted into other apps.
//
//   perfect  emerald            (hit the target length)
//   close    amber              (at least DAILY_CLOSE_FRACTION of it)
//   valid    paper              (any other valid word)
//   missed   an empty, sunken square, no ink outline (skipped / not reached)
// =============================================================================

import type { DailyRating } from "@/lib/game/daily";
import { INK_EDGE } from "./ui";

const FILLS: Record<DailyRating, string> = {
  perfect: `bg-accent ${INK_EDGE}`,
  close: `bg-near ${INK_EDGE}`,
  valid: `bg-paper ${INK_EDGE}`,
  missed: "border-2 border-line bg-surface-muted",
};

/** What each square means, in words (for screen readers). */
export const RATING_LABELS: Record<DailyRating, string> = {
  perfect: "perfect",
  close: "close",
  valid: "valid word",
  missed: "missed",
};

export function RatingSquare({ rating, size = "sm" }: { rating: DailyRating; size?: "sm" | "lg" }) {
  return (
    <span
      className={`inline-block shrink-0 ${size === "lg" ? "size-8 rounded-[6px]" : "size-5 rounded-[4px]"} ${FILLS[rating]}`}
      aria-hidden
    />
  );
}

/** A row of squares, one per pair, read out as e.g. "perfect, close, missed". */
export function RatingRow({ ratings, size = "lg" }: { ratings: DailyRating[]; size?: "sm" | "lg" }) {
  return (
    <div className="flex gap-1.5" role="img" aria-label={ratings.map((r) => RATING_LABELS[r]).join(", ")}>
      {ratings.map((r, i) => (
        <RatingSquare key={i} rating={r} size={size} />
      ))}
    </div>
  );
}
