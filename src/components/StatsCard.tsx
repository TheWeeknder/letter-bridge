// =============================================================================
// StatsCard — one tab's numbers on the Stats page, in one stamped card:
//
//   Normal                                   <- which mode these numbers are for
//     4          2            5               <- Played · Current streak · Best streak
//   Played  Current streak  Best streak
//         3                 12                <- Pairs skipped (or Average words) · Most words
//   Words per game
//     15+ ▕ 0 ▏                                <- one bar per range of words,
//     6–9 ▕███ 2 ▏                              the last game's row in emerald
//   ─────────────────────────────
//   [            Play            ]
//
// It only DRAWS the numbers it's given; StatsScreen picks the tab and reads
// the saved stats. (Survival can't skip, so its second row shows the average
// words per game instead of "Pairs skipped", which would always be 0.)
//
// DailyStatsCard is the Daily tab's card: the same layout, with the daily's
// own numbers (perfect days, best score) and a chart of how many perfect
// welds (🟩) each day got instead of words per game.
// =============================================================================

import { DAILY_TIER_PLAN } from "@/lib/game/config";
import { type DailyTotals, perfectRows } from "@/lib/game/dailyBook";
import { type DistributionRow, type ModeStats, averageWords, distributionRows } from "@/lib/game/stats";
import { CARD, LinkButton, SectionHeading } from "./ui";

/** One big number with its small label underneath. `wide` = half a row instead of a third. */
function Stat({ label, value, wide = false }: { label: string; value: string | number; wide?: boolean }) {
  return (
    <div className={`flex min-w-0 flex-col items-center ${wide ? "col-span-3" : "col-span-2"}`}>
      <span className="font-display text-headline leading-tight tabular-nums">{value}</span>
      <span className="text-xs text-muted">{label}</span>
    </div>
  );
}

/** One row of the chart: the range on the left, a bar as long as its share of games. */
function ChartRow({ row, top }: { row: DistributionRow; top: number }) {
  // At least a sliver (8%) so a 0 still has a little bar to sit in.
  const width = `${Math.max(8, (row.count / top) * 100)}%`;
  return (
    <li className="flex items-center gap-2.5 text-sm">
      <span className="w-12 shrink-0 text-right text-muted tabular-nums">{row.label}</span>
      <span className="flex min-w-0 flex-1">
        <span
          style={{ width }}
          className={
            "min-w-7 rounded-key px-2 text-right font-semibold tabular-nums " +
            (row.isLast ? "bg-accent text-on-accent ring-1 ring-foreground" : "bg-surface-muted")
          }
        >
          {row.count}
        </span>
      </span>
    </li>
  );
}

export function StatsCard({
  title,
  stats,
  streak,
  canSkip,
}: {
  title: string; // "All modes", "Classic", "Survival · 10s"…
  stats: ModeStats;
  streak: number; // the current day streak, as shown today (see streakFor)
  canSkip: boolean; // false for Survival: show the average words instead of skips
}) {
  const rows = distributionRows(stats);
  const top = Math.max(1, ...rows.map((row) => row.count)); // the longest bar fills the row
  const average = averageWords(stats);

  return (
    <section className={`flex w-full flex-col gap-5 p-5 text-left ${CARD}`}>
      <SectionHeading>{title}</SectionHeading>

      {/* Six columns: the first row's three numbers take two each, the second row's two take three. */}
      <div className="grid grid-cols-6 gap-x-2 gap-y-3 text-center">
        <Stat label="Played" value={stats.played} />
        <Stat label="Current streak" value={streak} />
        <Stat label="Best streak" value={stats.bestStreak} />
        {canSkip ? (
          <Stat label="Pairs skipped" value={stats.skipped} wide />
        ) : (
          // One decimal at most: 3.5, but 4 rather than 4.0.
          <Stat label="Average words" value={Math.round(average * 10) / 10} wide />
        )}
        <Stat label="Most words" value={stats.mostWords} wide />
      </div>

      <div className="flex flex-col gap-2">
        <h4 className="text-sm font-semibold">Words per game</h4>
        {stats.played === 0 ? (
          <p className="text-sm text-muted">No games yet. Your results will show up here.</p>
        ) : (
          <ol className="flex flex-col gap-1.5" aria-label="Number of games by words found">
            {rows.map((row) => (
              <ChartRow key={row.label} row={row} top={top} />
            ))}
          </ol>
        )}
      </div>

      <div className="border-t border-line pt-4">
        <LinkButton href="/solo" className="w-full">
          Play
        </LinkButton>
      </div>
    </section>
  );
}

/** The Daily tab: days played, the day streak, perfect days, best score and 🟩 per day. */
export function DailyStatsCard({ totals, streak }: { totals: DailyTotals; streak: number }) {
  const rows = perfectRows(totals, DAILY_TIER_PLAN.length);
  const top = Math.max(1, ...rows.map((row) => row.count));

  return (
    <section className={`flex w-full flex-col gap-5 p-5 text-left ${CARD}`}>
      <SectionHeading>Daily Weld</SectionHeading>

      <div className="grid grid-cols-6 gap-x-2 gap-y-3 text-center">
        <Stat label="Played" value={totals.played} />
        <Stat label="Current streak" value={streak} />
        <Stat label="Best streak" value={totals.bestStreak} />
        <Stat label="Perfect days" value={totals.perfectDays} wide />
        <Stat label="Best score" value={totals.bestPoints} wide />
      </div>

      <div className="flex flex-col gap-2">
        <h4 className="text-sm font-semibold">Perfect welds per day</h4>
        {totals.played === 0 ? (
          <p className="text-sm text-muted">No dailies yet. Play today&apos;s to start a streak.</p>
        ) : (
          <ol className="flex flex-col gap-1.5" aria-label="Number of days by perfect welds">
            {rows.map((row) => (
              <ChartRow key={row.label} row={row} top={top} />
            ))}
          </ol>
        )}
      </div>

      <div className="border-t border-line pt-4">
        <LinkButton href="/daily" className="w-full">
          Play today&apos;s
        </LinkButton>
      </div>
    </section>
  );
}
