"use client";
// =============================================================================
// StatsScreen — the Stats page's tabs (All · Normal · 10s · 5s · 3s · Sprint
// · Daily) and the card for the chosen tab. The numbers come from useStats
// (saved on this device after every solo game) and, for Daily, from
// useDailyBook (saved after each day's official run). "All" covers the
// endless solo modes; the Daily Weld keeps its own numbers.
//
// "use client": it reads localStorage and remembers which tab is open.
//
// The tabs follow the usual accessible pattern: a role="tablist" of buttons,
// the chosen one aria-selected, and the Left / Right arrow keys move between
// them (Home / End jump to the first / last).
// =============================================================================

import { type KeyboardEvent, useLayoutEffect, useRef, useState } from "react";
import { useDailyBook } from "@/hooks/useDailyBook";
import { useStats } from "@/hooks/useStats";
import { todayKey } from "@/lib/browser/statsStore";
import { isSprint, sprintLength } from "@/lib/game/modes";
import { STATS_TABS, type StatsTab, streakFor } from "@/lib/game/stats";
import { DailyStatsCard, StatsCard } from "./StatsCard";
import { FOCUS_RING, INK_EDGE } from "./ui";

/** A tab on this screen: one of the solo stats tabs, or the Daily Weld. */
type ScreenTab = StatsTab | "daily";

/** Every tab, in order: the solo ones, then Daily. */
const SCREEN_TABS: readonly ScreenTab[] = [...STATS_TABS, "daily"];

/** The short name on each tab (the mode cards call Zen "Classic"). */
function tabLabel(tab: ScreenTab): string {
  if (tab === "all") return "All";
  if (tab === "daily") return "Daily";
  if (tab === "zen") return "Classic";
  return isSprint(tab) ? "Sprint" : `${tab}s`;
}

/** The heading inside the card. */
function cardTitle(tab: StatsTab): string {
  if (tab === "all") return "All modes";
  if (tab === "zen") return "Classic";
  return isSprint(tab) ? `Sprint · ${sprintLength()}` : `Survival · ${tab}s`;
}

export function StatsScreen() {
  const { book } = useStats();
  const { book: daily } = useDailyBook();
  const [tab, setTab] = useState<ScreenTab>("all");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Next.js keeps this page alive (hidden) when you navigate away. This
  // cleanup runs as it's hidden, so the next visit opens on "All" again.
  useLayoutEffect(() => () => setTab("all"), []);

  /** Arrow keys move between tabs (and focus follows). */
  function onKeyDown(event: KeyboardEvent) {
    const index = SCREEN_TABS.indexOf(tab);
    const last = SCREEN_TABS.length - 1;
    const next =
      event.key === "ArrowRight" ? (index === last ? 0 : index + 1)
      : event.key === "ArrowLeft" ? (index === 0 ? last : index - 1)
      : event.key === "Home" ? 0
      : event.key === "End" ? last
      : null;
    if (next === null) return;
    event.preventDefault();
    setTab(SCREEN_TABS[next]);
    tabRefs.current[next]?.focus();
  }

  // Only ask the clock for today once there's a game to compare with. On the
  // server there are never any saved games, so the page can be pre-rendered
  // without reading the time (Next.js doesn't allow that).
  const streakOf = (s: { lastDay: string | null; currentStreak: number }) =>
    s.lastDay === null ? 0 : streakFor(s, todayKey());

  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <div
        role="tablist"
        aria-label="Game mode"
        onKeyDown={onKeyDown}
        className={`flex overflow-hidden rounded-button bg-panel shadow-stamp ${INK_EDGE}`}
      >
        {SCREEN_TABS.map((t, i) => {
          const selected = t === tab;
          return (
            <button
              key={t}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`stats-tab-${t}`}
              aria-selected={selected}
              aria-controls="stats-panel"
              tabIndex={selected ? 0 : -1}
              onClick={() => setTab(t)}
              className={
                // flex-auto: each tab is as wide as its name, plus an equal share of what's left.
                "min-h-11 flex-auto px-1.5 text-sm font-semibold transition-colors duration-150 ease-snap " +
                (i > 0 ? "border-l border-line " : "") +
                (selected ? "bg-foreground text-background " : "hover:bg-surface-muted ") +
                FOCUS_RING
              }
            >
              {tabLabel(t)}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" id="stats-panel" aria-labelledby={`stats-tab-${tab}`}>
        {tab === "daily" ? (
          <DailyStatsCard totals={daily.totals} streak={streakOf(daily.totals)} />
        ) : (
          <StatsCard
            title={cardTitle(tab)}
            stats={book[tab]}
            streak={streakOf(book[tab])}
            canSkip={tab === "all" || tab === "zen" || isSprint(tab)} // Survival can't skip
          />
        )}
      </div>
    </div>
  );
}
