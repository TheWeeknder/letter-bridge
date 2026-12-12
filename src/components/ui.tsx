// =============================================================================
// ui.tsx — small building blocks shared by every screen, so headings, buttons,
// cards and inputs look the same everywhere. The look comes from the design
// tokens in globals.css (see DESIGN.md): warm paper colours, and cards and
// buttons drawn like stickers: a 2px ink outline with a solid "stamp" shadow
// offset to the bottom right. Pressing a button slides it into its shadow.
//
// The type scale (biggest to smallest). Headlines are deliberately big, all
// in the serif font (font-display):
//   hero number    text-8xl      the final score, in the serif (the playing
//                                letters are text-7xl, in Atkinson)
//   ScreenHeader   text-display  40px, one per screen: "Game over"
//   big choice     text-headline 32px, e.g. "Streak" / "Sprint" in ModePicker
//   SectionHeading text-section  22px, sentence case: "High scores · 10s"
//   captions       text-sm       text-muted
// Colour: emerald (accent) for the main action and good news, red (danger)
// only for problems. Text on emerald is dark (on-accent). Token colours
// switch for dark mode by themselves (in dark mode the "ink" turns light).
// =============================================================================

import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

/**
 * A screen's title with an optional line of explanation underneath. The
 * subtitle is muted grey by default; `strong` makes it full-strength text
 * (used on the multiplayer game-over screen).
 */
export function ScreenHeader({
  title,
  subtitle,
  strong = false,
}: {
  title: string;
  subtitle?: ReactNode;
  strong?: boolean;
}) {
  return (
    <header className="flex flex-col items-center gap-2 text-center">
      <h2 className="font-display text-display">{title}</h2>
      {subtitle && <p className={`max-w-sm text-base ${strong ? "" : "text-muted"}`}>{subtitle}</p>}
    </header>
  );
}

/** A heading above a group of things on a screen (a list, a picker…). */
export function SectionHeading({ children }: { children: ReactNode }) {
  return <h3 className="font-display text-section">{children}</h3>;
}

/** The emerald focus ring every clickable thing shares (keyboard users see it). */
export const FOCUS_RING = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/** The ink outline every card, button and key shares. */
export const INK_EDGE = "border-2 border-foreground";

/**
 * The "press": while held, a stamped button slides 2px towards its shadow and
 * the shadow shrinks, so it looks pushed into the page. (Not when disabled,
 * and no movement for players who asked for reduced motion.)
 */
const PRESS =
  "transition-[background-color,translate,box-shadow] duration-100 ease-snap " +
  "active:not-disabled:shadow-stamp-sm motion-safe:active:not-disabled:translate-x-0.5 " +
  "motion-safe:active:not-disabled:translate-y-0.5";

/** Classes shared by every button. */
export const BUTTON_BASE =
  `min-h-12 rounded-button px-6 py-3 font-bold shadow-stamp ${INK_EDGE} ${PRESS} ` +
  "disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none " +
  FOCUS_RING;

export const BUTTON_VARIANTS = {
  // The main action: solid emerald with dark text.
  primary: "bg-accent text-on-accent hover:bg-emerald-400",
  // The other choices: a paper card, a little darker on hover.
  secondary: "bg-panel hover:bg-surface-muted",
} as const;

/**
 * A "key" you pick from a small set (the mode buttons): a small stamped
 * button. Pair with CHOICE_KEY_STATE:
 * - selected / idle: where a key stays chosen (the lobby: the host picks,
 *   then presses Start): paper coloured, emerald once chosen.
 * - action: where tapping a key DOES something right away (solo's mode
 *   cards start a game or open the timed modes): solid emerald, the main
 *   action colour, because there's no "chosen" state to tell apart.
 */
export const CHOICE_KEY =
  "flex h-key items-center justify-center rounded-button text-keycap font-bold tabular-nums shadow-stamp " +
  `${INK_EDGE} ${PRESS} ` +
  FOCUS_RING;

export const CHOICE_KEY_STATE = {
  selected: "bg-accent text-on-accent",
  idle: "bg-panel hover:bg-surface-muted",
  action: "bg-accent text-on-accent hover:bg-emerald-400",
} as const;

/** A card or panel: paper on the page, with an ink outline and a stamp shadow. */
export const CARD = `rounded-card bg-panel shadow-stamp-lg ${INK_EDGE}`;

/**
 * A list in a card, one row per item with a thin line between rows (high
 * scores, players, standings). A smaller shadow than CARD: lists are quieter.
 */
export const LIST_CARD = `divide-y divide-line overflow-hidden rounded-card bg-panel shadow-stamp ${INK_EDGE} text-left`;

/**
 * A text box: bright paper with an ink outline and a stamp shadow. While you
 * type in it the shadow turns emerald, so you can see where your typing goes.
 */
export const INPUT_BASE =
  "min-h-12 w-full min-w-0 rounded-button border-2 bg-paper px-4 text-center outline-none " +
  "transition-[border-color,box-shadow] duration-150 ease-snap placeholder:text-muted";

/** The outline and shadow for INPUT_BASE: normal, or red after a wrong try. */
export const INPUT_BORDER = {
  normal: "border-foreground shadow-stamp focus:shadow-stamp-accent",
  invalid: "border-danger shadow-stamp-danger",
} as const;

/**
 * A little sticker: an emerald label with an ink outline, for short tags like
 * "host" or "New high score!" (like a price sticker on a book).
 */
export const STICKER = `inline-block rounded-key bg-accent px-1.5 font-bold text-on-accent ${INK_EDGE}`;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof BUTTON_VARIANTS;
}

/** A standard button. "primary" = the main action, "secondary" = the other choices. */
export function Button({ variant = "primary", className = "", type = "button", ...rest }: ButtonProps) {
  return <button type={type} className={`${BUTTON_BASE} ${BUTTON_VARIANTS[variant]} ${className}`} {...rest} />;
}

/** A link that looks like a Button (for moving to another page, e.g. "Play classic"). */
export function LinkButton({
  href,
  variant = "primary",
  className = "",
  onClick,
  children,
}: {
  href: string;
  variant?: keyof typeof BUTTON_VARIANTS;
  className?: string;
  onClick?: () => void; // runs before navigating (e.g. leave a room)
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={`${BUTTON_BASE} ${BUTTON_VARIANTS[variant]} flex items-center justify-center ${className}`}
    >
      {children}
    </Link>
  );
}

/**
 * A quiet pill: quieter than a Button (no fill, no shadow) but clearly
 * something you can tap: full-strength bold text, 44px tall, and an ink
 * outline appears on hover. Used by BackLink, "Not now" and Zen's Exit.
 */
export const QUIET_BUTTON =
  "group inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 border-transparent px-4 text-sm font-semibold " +
  "transition-colors duration-150 ease-snap hover:border-foreground " +
  FOCUS_RING;

/**
 * An outlined pill: the same size as QUIET_BUTTON, but the ink outline is
 * ALWAYS there, so it reads as a button at a glance (hover / press tint it).
 * For Skip, which you need to spot quickly mid-game, on every screen that
 * has one (PlayingScreen: Zen and Sprint; DailyPlayingScreen).
 */
export const OUTLINE_BUTTON =
  `group inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-semibold ${INK_EDGE} ` +
  "transition-colors duration-150 ease-snap hover:bg-surface-muted active:bg-surface-muted " +
  FOCUS_RING;

/**
 * The top bar's stats and light/dark buttons: an ink ring on hover. On phones
 * a round 44px icon button; from tablet width up (`md:`) a pill with a word
 * beside the icon (put the word in a NAV_LABEL span).
 */
export const ICON_BUTTON =
  "flex h-11 min-w-11 items-center justify-center gap-2 rounded-full border-2 border-transparent md:px-3 " +
  "transition-colors duration-150 ease-snap hover:border-foreground " +
  FOCUS_RING;

/** The word beside a top-bar icon: hidden on phones (no room), shown from `md:` up. Same weight as button labels. */
export const NAV_LABEL = "hidden text-base font-bold md:inline";

/**
 * The stat card under a big score (game over, Zen summary): one stamped card
 * split into equal cells. Pass StatCells as children.
 */
export function StatCard({ children, columns }: { children: ReactNode; columns: 2 | 3 }) {
  const cols = columns === 3 ? "grid-cols-3" : "grid-cols-2";
  return (
    <div className={`grid w-full divide-x divide-line rounded-card bg-panel shadow-stamp ${INK_EDGE} ${cols}`}>
      {children}
    </div>
  );
}

/**
 * One cell of a StatCard: a small label on top, a bold value below (emerald
 * when `accent`). Values are in the serif, except a `word` (e.g. the longest
 * word), which stays in Atkinson so look-alike letters (I / l) stay distinct.
 */
export function StatCell({
  label,
  value,
  accent = false,
  word = false,
}: {
  label: string;
  value: string | number;
  accent?: boolean;
  word?: boolean;
}) {
  return (
    <div className={"flex min-w-0 flex-col items-center gap-0.5 px-2 py-3 " + (accent ? "text-accent-text" : "")}>
      <div className="text-sm font-semibold">{label}</div>
      {/* truncate + title: a long word never pushes the card wider. */}
      <div
        className={`max-w-full truncate font-bold tabular-nums ${word ? "text-xl" : "font-display text-2xl"}`}
        title={String(value)}
      >
        {value}
      </div>
    </div>
  );
}

/**
 * The "← Back" / "Leave room" link at the bottom of a screen, in the
 * QUIET_BUTTON style with a drawn arrow.
 */
/** The drawn "←" for BackLink and BackButton. It nudges left on hover, hinting "go back". */
function BackArrow() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="transition-transform duration-150 ease-snap group-hover:-translate-x-0.5"
    >
      <path d="M19 12H5M12 19l-7-7 7-7" />
    </svg>
  );
}

export function BackLink({
  href = "/",
  onClick,
  children = "Back",
}: {
  href?: string;
  onClick?: () => void; // runs before navigating (e.g. leave a room)
  children?: ReactNode;
}) {
  return (
    <Link href={href} onClick={onClick} className={QUIET_BUTTON}>
      <BackArrow />
      {children}
    </Link>
  );
}

/**
 * Looks exactly like BackLink, but stays on the same page: for going back a
 * step inside one screen (e.g. from the timed modes to "Pick a mode").
 */
export function BackButton({ onClick, children = "Back" }: { onClick: () => void; children?: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={QUIET_BUTTON}>
      <BackArrow />
      {children}
    </button>
  );
}

/** The drawn icons for the mode cards, 18px, in the text colour (simple line drawings). */
const MODE_ICON_PATHS = {
  // Classic: no clock, as long as you like.
  infinity: <path d="M12 12c-2-2.67-4-4-6-4a4 4 0 1 0 0 8c2 0 4-1.33 6-4Zm0 0c2 2.67 4 4 6 4a4 4 0 0 0 0-8c-2 0-4 1.33-6 4Z" />,
  // Timed: a stopwatch.
  stopwatch: (
    <>
      <path d="M10 2h4M12 14l3-3" />
      <circle cx="12" cy="14" r="8" />
    </>
  ),
  // Survival: keep the streak alive.
  flame: (
    <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
  ),
  // Sprint: fast.
  bolt: <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />,
} as const;

/** One mode-card icon by name (pass it to ModeCard's `icon`). */
export function ModeIcon({ name }: { name: keyof typeof MODE_ICON_PATHS }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {MODE_ICON_PATHS[name]}
    </svg>
  );
}

/**
 * One mode's card on the mode screens: a stamped card with the mode's name
 * (with an optional small icon in a little emerald sticker circle beside it),
 * an optional one-line explanation, its key(s) and (optionally) the bests
 * under them.
 * Used by ModeChoice (Classic / Timed) and ModePicker (Survival / Sprint).
 * Pass a drawn icon (see ModeIcon) as `icon`; it's decoration only.
 */
export function ModeCard({
  title,
  hint,
  icon,
  best,
  children,
}: {
  title: string;
  hint?: string; // left out (or "") = no explanation line
  icon?: ReactNode;
  best?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={`flex w-full max-w-sm flex-col gap-3 p-4 text-center ${CARD}`}>
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-center gap-2">
          {icon && (
            <span
              className={`flex size-8 items-center justify-center rounded-full bg-accent text-on-accent ${INK_EDGE}`}
              aria-hidden
            >
              {icon}
            </span>
          )}
          <SectionHeading>{title}</SectionHeading>
        </div>
        {hint && <p className="text-sm">{hint}</p>}
      </div>
      <div className="flex flex-col gap-1.5">
        {children}
        {best}
      </div>
    </section>
  );
}
