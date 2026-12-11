// =============================================================================
// AppShell — the frame around every screen: the top bar (the "Weld" wordmark,
// a link home, a link to your stats and the light/dark switch, with an ink
// line under it) and the current screen below.
// TOP BAR: on phones the wordmark is on the left and the buttons on the right,
// both inside the same column as the screen so they line up with it. From
// tablet width up (`md:`, 768px) the wordmark is centred on the whole bar and
// the buttons sit at the window's right edge.
// Used by the landing page, solo (app/solo) and multiplayer (app/friends,
// app/room/…).
//
// THE PAGE NEVER SCROLLS: the outer box is exactly as tall as the visible
// screen (--vvh, kept up to date by useVisualViewportHeight; it shrinks when
// the phone keyboard opens). The top bar keeps its size and the screen area
// takes the rest. If a screen is ever taller than that (a long standings
// list, the waiting room on a short window), only the screen area scrolls;
// the top bar stays put. The scroll area is full width (its scrollbar sits
// at the window's edge); the screen itself sits in a centred column inside.
//
// FOOTER (optional, only the home page passes one): drawn below the column,
// inside the scroll area, full width, so it scrolls with the page and sits
// at the bottom even when the page is short.
// =============================================================================

import Link from "next/link";
import type { ReactNode } from "react";
import { APP_NAME_ENDS } from "@/lib/brand";
import { ThemeToggle } from "./ThemeToggle";
import { ICON_BUTTON } from "./ui";

export function AppShell({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    // Exactly the visible height (100dvh until the hook has measured it).
    <div className="flex h-[var(--vvh,100dvh)] flex-col overflow-hidden">
      {/* The app's name, small, so each screen's own title ("How to play",
          "Game over") is the clear headline. shrink-0: never squashed. */}
      <header className="shrink-0 border-b-2 border-foreground">
        <div className="relative mx-auto flex h-16 w-full max-w-xl items-center justify-between px-6 compact:h-12 md:max-w-none md:justify-end">
          {/* md:absolute + left-1/2: centred on the bar, whatever the switch beside it takes. */}
          <h1 className="font-display text-3xl compact:text-2xl md:absolute md:left-1/2 md:-translate-x-1/2">
            {/* "Weld" with the W and d in emerald: the start and end letters,
                welded into one word, just like an answer in the game. */}
            <Link href="/">
              <span className="text-accent">{APP_NAME_ENDS.first}</span>
              {APP_NAME_ENDS.middle}
              <span className="text-accent">{APP_NAME_ENDS.last}</span>
            </Link>
          </h1>
          {/* -mr-2.5: the last icon (not its 44px tap area) lines up with the column edge. */}
          <div className="-mr-2.5 flex items-center">
            <Link
              href="/stats"
              aria-label="Your stats"
              title="Your stats"
              className={ICON_BUTTON}
            >
              {/* A little bar chart: three outlined bars joined side by side
                  (medium, tallest, shortest), standing on the bottom edge. */}
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M4 20V11h5V4h6v9h5v7z" />
                <path d="M9 11v9M15 13v7" />
              </svg>
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* The scroll area: takes the rest of the height (flex-1), may shrink
          below its content (min-h-0) and then scrolls inside itself. It's
          FULL WIDTH on purpose: a scrollbar sits on the right edge of
          whatever scrolls, so this puts it at the window's edge instead of
          right next to the narrow game column. */}
      <main className="flex min-h-0 w-full flex-1 flex-col overflow-y-auto">
        {/* The column the screen lives in: centred, at most max-w-xl wide.
            flex-1: at least as tall as the scroll area (the playing screen
            and the 3 · 2 · 1 fill it), and taller when the content needs it,
            which is when the scroll area above starts scrolling.
            justify-center-safe: centred, but if the content is too tall it
            starts at the top instead of being cut off above. */}
        <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center-safe gap-8 px-6 pt-8 pb-4 compact:pt-3">
          {children}
        </div>
        {footer}
      </main>
    </div>
  );
}
