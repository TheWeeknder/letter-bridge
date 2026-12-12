// =============================================================================
// HomeSections — the home page below the Play buttons, for first-time
// visitors who scroll before they play:
//
//   WaysToPlay    "Ways to play": the four ways in, one short row each:
//                 Classic (no clock), Timed (Survival and Sprint),
//                 the Daily Weld (with the squares key) and With friends
//   HomeFaq       "Questions": four tap-to-open answers
//   ClosingBlock  "A new Weld every day." + Play the Daily Weld, then
//                 "Enjoying Weld? Send it to a friend." + Share Weld
//
// The top of the page (the tiles, "How to play", the daily card and the
// Play buttons) still fits the screen without scrolling; all of this sits
// below it.
//
// Plain server components: no hooks, so the page stays fast, plain HTML.
// The FAQ opens with the browser's own <details> (no JavaScript, and it
// works with the keyboard and screen readers). Only the Share button needs
// the browser (ShareGameButton). Numbers come from config.ts, and the
// squares key from RuleParts (shared with the daily rules pop-up), so this
// can't drift from the real rules.
// =============================================================================

import type { ReactNode } from "react";
import { APP_NAME } from "@/lib/brand";
import {
  DAILY_CLOSE_FRACTION,
  DAILY_MAX_AVERAGE,
  DAILY_SECONDS,
  DAILY_SKIPS,
  DAILY_TARGET_BONUS,
  DAILY_TIER_PLAN,
  SURVIVAL_LIVES,
} from "@/lib/game/config";
import { sprintDuration } from "@/lib/game/modes";
import { RatingKey, RuleIcon } from "./RuleParts";
import { ShareGameButton } from "./ShareGameButton";
import { LIST_CARD, LinkButton, SectionHeading } from "./ui";

const pairs = DAILY_TIER_PLAN.length;

// The worked example in "How is a pair's average worked out?", with the same
// sums as rateWord() in lib/game/daily.ts, so it stays right if config changes.
// With today's settings: average 6 -> green from 7 letters, yellow from 5.
const EXAMPLE_AVERAGE = 6;
const exampleGreen = EXAMPLE_AVERAGE + DAILY_TARGET_BONUS;
const exampleYellow = Math.ceil(exampleGreen * DAILY_CLOSE_FRACTION);
const minutes = DAILY_SECONDS / 60;

/** One row of "Ways to play": an icon, a bold lead, then the details. */
function ModeRow({ icon, lead, children }: { icon: ReactNode; lead: string; children: ReactNode }) {
  return (
    <li className="flex gap-3 px-4 py-4 text-sm">
      <RuleIcon>{icon}</RuleIcon>
      <span>
        <strong>{lead}</strong> {children}
      </span>
    </li>
  );
}

export function WaysToPlay() {
  return (
    <section id="ways-to-play" aria-labelledby="ways-to-play-title" className="flex w-full flex-col gap-3">
      <h3 id="ways-to-play-title" className="font-display text-section">
        Ways to play
      </h3>
      <ul className={LIST_CARD}>
        <ModeRow
          lead="Classic."
          icon={
            // A play button, as tall as the other icons (3 to 21) and set a
            // little left of centre, so it LOOKS centred (a triangle's weight
            // sits on its flat side).
            <path d="M6 3v18l14-9z" />
          }
        >
          No clock: take your time, and skip any pair you&apos;re stuck on.
        </ModeRow>
        <ModeRow
          lead="Timed."
          icon={
            <>
              {/* A stopwatch: these modes race the clock. */}
              <circle cx="12" cy="13" r="8" />
              <path d="M12 9v4l2 2M9 2h6" />
            </>
          }
        >
          Survival: a fresh timer for every word, and {SURVIVAL_LIVES} lives. Sprint: one clock, {sprintDuration()}{" "}
          long, for as many words as you can. Play alone or with friends; your best scores are saved on this device.
        </ModeRow>
        <li className="flex gap-3 px-4 py-4 text-sm">
          {/* A calendar: one puzzle a day. */}
          <RuleIcon>
            <rect x="3" y="5" width="18" height="16" rx="2" />
            <path d="M3 10h18M8 3v4M16 3v4" />
          </RuleIcon>
          <span className="flex flex-col gap-2">
            <span>
              <strong>The Daily Weld.</strong> One puzzle a day, the same for everyone: {pairs} pairs in {minutes}{" "}
              minutes, with {DAILY_SKIPS} skip. Beat each pair&apos;s hidden average word length. Only your first run
              counts for the board.
            </span>
            <RatingKey />
          </span>
        </li>
        <ModeRow
          lead="With friends."
          icon={
            <>
              <circle cx="9" cy="8" r="3" />
              <path d="M3 20a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M18 14a6 6 0 0 1 3 6" />
            </>
          }
        >
          Make a room, send your friends its code, and race the same letters live.
        </ModeRow>
      </ul>
    </section>
  );
}

/** One question: tap it to show the answer. */
function Question({ question, children }: { question: string; children: ReactNode }) {
  return (
    <li>
      <details className="group">
        <summary
          className={
            "flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 font-semibold " +
            "transition-colors duration-150 ease-snap hover:bg-surface-muted [&::-webkit-details-marker]:hidden " +
            // Inside the card's rounded, clipped edge: the focus ring sits inside.
            "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
          }
        >
          {question}
          {/* "+" that turns into "×" when the answer is open. */}
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            className="shrink-0 text-accent-text motion-safe:transition-transform motion-safe:duration-150 group-open:rotate-45"
            aria-hidden
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
        </summary>
        <p className="px-4 pb-4 text-sm">{children}</p>
      </details>
    </li>
  );
}

export function HomeFaq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="flex w-full flex-col gap-3">
      <h3 id="faq-title" className="font-display text-section">
        Questions
      </h3>
      <ul className={LIST_CARD}>
        <Question question="What counts as a word?">
          Any of over 240,000 English words with 3 or more letters, from the ENABLE and SCOWL word lists plus newer words
          and slang from Wiktionary. Names like Slovenia are fine to type, though they never set a daily pair&apos;s
          average (that comes from the 10,000 most common English words).
        </Question>
        <Question question="How is a pair's average worked out?">
          We take every word that fits the pair from the 10,000 most common English words, and work out their average
          length, rounded to a whole number (never more than {DAILY_MAX_AVERAGE}). Beat it, even by one letter, for a
          green square. For example, if a pair&apos;s average is {EXAMPLE_AVERAGE}, a word of {exampleGreen} letters or
          more is green, and {exampleYellow} to {exampleGreen - 1} letters is yellow.
        </Question>
        <Question question="Why does only my first daily run count?">
          Everyone gets the same {pairs} pairs, so your first try is the fair one to compare on the board and for your
          streak. After that, Practice replays the same pairs as often as you like.
        </Question>
        <Question question="What's the difference between Classic and playing with friends?">
          Classic is you on your own, with no clock (or against one, in the Timed modes), and your best scores saved
          on this device. With friends is a live room: everyone gets the same letters at the same time, and your
          scores are compared at the end.
        </Question>
      </ul>
    </section>
  );
}

export function ClosingBlock() {
  return (
    <section aria-labelledby="closing-title" className="flex w-full flex-col items-center gap-4 text-center mb-5">
      <SectionHeading>
        <span id="closing-title">A new {APP_NAME} every day.</span>
      </SectionHeading>
      <p className="max-w-sm text-balance text-muted">
        {pairs} pairs, {minutes} minutes, the same puzzle for everyone. A new one every midnight.
      </p>
      <LinkButton href="/daily" className="w-full">
        Play the Daily {APP_NAME}
      </LinkButton>
      <p className="mt-4 font-semibold">Enjoying {APP_NAME}? Send it to a friend.</p>
      <ShareGameButton />
    </section>
  );
}
