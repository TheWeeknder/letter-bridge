"use client";
// =============================================================================
// HomeNav — the ways in on the home page: the Daily Weld card, Play classic
// and Play with friends.
//
// WHY it's its own (browser) component: there should be exactly ONE emerald
// button, the main thing to do next. Before today's Daily Weld that's the
// daily card's "Play daily challenge"; once you've played it, it's "Play classic".
// Knowing which needs today's date and your saved result, which only the
// browser has. (While the page is built on the server, the day isn't known
// yet, so it starts as "not played".) Once you've played, it also asks the
// global board for your place, shown on the daily card.
// =============================================================================

import { useDailyBoard } from "@/hooks/useDailyBoard";
import { useDailyBook } from "@/hooks/useDailyBook";
import { useToday } from "@/hooks/useToday";
import { DailyCard } from "./DailyCard";
import { LinkButton } from "./ui";

export function HomeNav() {
  const day = useToday();
  const { book } = useDailyBook();
  const saved = day ? book.days[day] : undefined;
  const { view } = useDailyBoard(day, saved !== undefined);
  const place = view?.you ? { rank: view.you.rank, players: view.players } : null;

  return (
    <nav className="flex w-full max-w-xs flex-col gap-3" aria-label="Choose a mode">
      <DailyCard day={day} saved={saved} place={place} />
      <LinkButton href="/solo" variant={saved ? "primary" : "secondary"}>
        Play classic
      </LinkButton>
      <LinkButton href="/friends" variant="secondary">
        Play with friends
      </LinkButton>
    </nav>
  );
}
