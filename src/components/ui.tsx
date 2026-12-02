// =============================================================================
// ui.tsx — small building blocks shared by every screen, so headings, buttons,
// cards and inputs look the same everywhere. The look comes from the design
// tokens in globals.css (see DESIGN.md): flat surfaces, pill buttons, square
// letter tiles and small rounded keys.
//
// The type scale (biggest to smallest). Headlines are deliberately big and
// chunky, all in the slab font (font-display):
//   hero number    text-7xl      the one thing to look at (letters, final score)
//   ScreenHeader   text-display  40px, one per screen: "Game over"
//   big choice     text-headline 32px, e.g. "Streak" / "Sprint" in ModePicker
//   SectionHeading text-section  22px, sentence case: "High scores · 10s"
//   captions       text-sm       text-muted
// Colour: emerald (accent) for the main action and good news, red (danger)
// only for problems. Token colours switch for dark mode by themselves.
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

/** Classes shared by every pill button. */
export const BUTTON_BASE =
  "min-h-12 rounded-full px-6 py-3 font-bold transition-colors duration-150 ease-snap " +
  "disabled:cursor-not-allowed disabled:opacity-40 " +
  FOCUS_RING;

export const BUTTON_VARIANTS = {
  // The main action: solid emerald.
  primary: "bg-accent text-white hover:bg-emerald-600",
  // The other choices: a thin outline, filled lightly on hover.
  secondary: "border border-foreground hover:bg-surface-muted",
} as const;

/**
 * A "key" you pick from a small set (the mode buttons). Pair with
 * CHOICE_KEY_STATE:
 * - selected / idle: where a key stays chosen (the lobby: the host picks,
 *   then presses Start): grey like an on-screen keyboard key, emerald once
 *   chosen.
 * - action: where tapping a key DOES something right away (solo's mode
 *   cards start a game or open the timed modes): solid emerald, the main
 *   action colour, because there's no "chosen" state to tell apart.
 */
export const CHOICE_KEY =
  "flex h-key items-center justify-center rounded-key text-keycap font-bold tabular-nums " +
  "transition-colors duration-150 ease-snap " +
  FOCUS_RING;

export const CHOICE_KEY_STATE = {
  selected: "bg-accent text-white",
  idle: "bg-key hover:bg-key/70",
  action: "bg-accent text-white hover:bg-emerald-600",
} as const;

/**
 * A list in a quiet bordered card, one row per item with a thin line between
 * rows (high scores, players, standings).
 */
export const LIST_CARD = "divide-y divide-line overflow-hidden rounded-card border border-line text-left";

/** A text box: a 2px tile-style border that darkens while you type in it. */
export const INPUT_BASE =
  "min-h-12 w-full min-w-0 rounded-card border-2 bg-transparent px-4 text-center outline-none " +
  "transition-colors duration-150 placeholder:text-muted";

/** The border colours for INPUT_BASE: normal, or red after a wrong try. */
export const INPUT_BORDER = {
  normal: "border-tile-border focus:border-foreground",
  invalid: "border-danger",
} as const;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof BUTTON_VARIANTS;
}

/** A standard button. "primary" = the main action, "secondary" = the other choices. */
export function Button({ variant = "primary", className = "", type = "button", ...rest }: ButtonProps) {
  return <button type={type} className={`${BUTTON_BASE} ${BUTTON_VARIANTS[variant]} ${className}`} {...rest} />;
}

/** A link that looks like a Button (for moving to another page, e.g. "Play solo"). */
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
 * A quiet pill: quieter than a Button (no fill, no border) but clearly
 * something you can tap: full-strength bold text, 44px tall, a light fill on
 * hover. Used by BackLink and by Zen's Exit / Skip buttons.
 */
export const QUIET_BUTTON =
  "group inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-semibold " +
  "transition-colors duration-150 ease-snap hover:bg-surface-muted " +
  FOCUS_RING;

/**
 * The stat card under a big score (game over, Zen summary): one bordered card
 * split into equal cells. Pass StatCells as children.
 */
export function StatCard({ children, columns }: { children: ReactNode; columns: 2 | 3 }) {
  const cols = columns === 3 ? "grid-cols-3" : "grid-cols-2";
  return <div className={`grid w-full divide-x divide-line rounded-card border border-line ${cols}`}>{children}</div>;
}

/** One cell of a StatCard: a small label on top, a bold value below (emerald when `accent`). */
export function StatCell({ label, value, accent = false }: { label: string; value: string | number; accent?: boolean }) {
  return (
    <div className={"flex min-w-0 flex-col items-center gap-0.5 px-2 py-3 " + (accent ? "text-accent-text" : "")}>
      <div className="text-sm font-semibold">{label}</div>
      {/* truncate + title: a long word never pushes the card wider. */}
      <div className="max-w-full truncate text-xl font-bold tabular-nums" title={String(value)}>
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
  // Normal: no clock, as long as you like.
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
 * One mode's card on the mode screens: a bordered box with the mode's name
 * (with an optional small icon in a soft emerald circle beside it), a
 * one-line explanation, its key(s) and (optionally) the bests under them.
 * Used by ModeChoice (Normal / Timed) and ModePicker (Survival / Sprint).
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
  hint: string;
  icon?: ReactNode;
  best?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex w-full max-w-sm flex-col gap-3 rounded-card border border-line p-4 text-center">
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-center gap-2">
          {icon && (
            <span className="flex size-8 items-center justify-center rounded-full bg-accent/15 text-accent-text" aria-hidden>
              {icon}
            </span>
          )}
          <SectionHeading>{title}</SectionHeading>
        </div>
        <p className="text-sm">{hint}</p>
      </div>
      <div className="flex flex-col gap-1.5">
        {children}
        {best}
      </div>
    </section>
  );
}
