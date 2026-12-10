"use client";
// =============================================================================
// StatsScreen — the Stats page's tabs (All · Normal · 10s · 5s · 3s · Sprint)
// and the card for the chosen tab. The numbers come from useStats (saved on
// this device after every solo game).
//
// "use client": it reads localStorage and remembers which tab is open.
//
// The tabs follow the usual accessible pattern: a role="tablist" of buttons,
// the chosen one aria-selected, and the Left / Right arrow keys move between
// them (Home / End jump to the first / last).
// =============================================================================

import { type KeyboardEvent, useLayoutEffect, useRef, useState } from "react";
import { useStats } from "@/hooks/useStats";
import { todayKey } from "@/lib/browser/statsStore";
import { isSprint, sprintLength } from "@/lib/game/modes";
import { STATS_TABS, type StatsTab, streakFor } from "@/lib/game/stats";
import { StatsCard } from "./StatsCard";
import { FOCUS_RING, INK_EDGE } from "./ui";

/** The short name on each tab (the mode cards call Zen "Normal"). */
function tabLabel(tab: StatsTab): string {
  if (tab === "all") return "All";
  if (tab === "zen") return "Normal";
  return isSprint(tab) ? "Sprint" : `${tab}s`;
}

/** The heading inside the card. */
function cardTitle(tab: StatsTab): string {
  if (tab === "all") return "All modes";
  if (tab === "zen") return "Normal";
  return isSprint(tab) ? `Sprint · ${sprintLength()}` : `Survival · ${tab}s`;
}

export function StatsScreen() {
  const { book } = useStats();
  const [tab, setTab] = useState<StatsTab>("all");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Next.js keeps this page alive (hidden) when you navigate away. This
  // cleanup runs as it's hidden, so the next visit opens on "All" again.
  useLayoutEffect(() => () => setTab("all"), []);

  /** Arrow keys move between tabs (and focus follows). */
  function onKeyDown(event: KeyboardEvent) {
    const index = STATS_TABS.indexOf(tab);
    const last = STATS_TABS.length - 1;
    const next =
      event.key === "ArrowRight" ? (index === last ? 0 : index + 1)
      : event.key === "ArrowLeft" ? (index === 0 ? last : index - 1)
      : event.key === "Home" ? 0
      : event.key === "End" ? last
      : null;
    if (next === null) return;
    event.preventDefault();
    setTab(STATS_TABS[next]);
    tabRefs.current[next]?.focus();
  }

  const stats = book[tab];
  // Only ask the clock for today once there's a game to compare with. On the
  // server there are never any saved games, so the page can be pre-rendered
  // without reading the time (Next.js doesn't allow that).
  const streak = stats.lastDay === null ? 0 : streakFor(stats, todayKey());
  const survival = tab !== "all" && tab !== "zen" && !isSprint(tab);

  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <div
        role="tablist"
        aria-label="Game mode"
        onKeyDown={onKeyDown}
        className={`flex overflow-hidden rounded-button bg-panel shadow-stamp ${INK_EDGE}`}
      >
        {STATS_TABS.map((t, i) => {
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
        <StatsCard title={cardTitle(tab)} stats={stats} streak={streak} canSkip={!survival} />
      </div>
    </div>
  );
}
