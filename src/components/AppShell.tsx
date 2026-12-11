// =============================================================================
// AppShell — the frame around every screen: the top bar (the "Weld" wordmark,
// a link home, links to the Daily Weld archive and your stats, and the
// light/dark switch, with an ink line under it) and the current screen below.
// TOP BAR: the wordmark on the left and the buttons on the right, inside the
// same column as the screen (max-w-xl, px-6), so they line up with its edges
// at every width. From tablet width up each button also shows a word
// ("Archive", "Stats", "Dark mode"); phones have no room, so they show only the icons. On phones the ink line under the bar runs edge to edge;
// from tablet width up (`md:`, 768px) it's only as wide as the column, like
// the cards below it, so the bar doesn't stretch across a wide window.
// Used by the landing page, solo (app/solo) and multiplayer (app/friends,
// app/room/…).
//
// THE WINDOW NEVER SCROLLS: the outer box is exactly as tall as the visible
// screen (--vvh, kept up to date by useVisualViewportHeight; it shrinks when
// the phone keyboard opens). If a screen is taller than that (the home page,
// a long standings list, the waiting room on a short window), the OUTER BOX
// scrolls: its scrollbar runs the full height of the window, with the top bar
// pinned (sticky) at the top. The screen itself sits in a centred column
// inside.
//
// FOOTER (optional, only the home page passes one): drawn below the column,
// inside the scroll area, full width, so it scrolls with the page and sits
// at the bottom even when the page is short.
// =============================================================================

import Link from "next/link";
import type { ReactNode } from "react";
import { APP_NAME } from "@/lib/brand";
import { ThemeToggle } from "./ThemeToggle";
import { ICON_BUTTON, NAV_LABEL } from "./ui";
import { WeldWordmark } from "./WeldLogo";

export function AppShell({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    // Exactly the visible height (100dvh until the hook has measured it).
    // This box is the scroller (overflow-y-auto), so its scrollbar sits at the
    // window's edge, full height. `relative` keeps absolutely positioned
    // children (like the hidden `sr-only` status text in the Share button)
    // inside it: without it they escaped, stretched the WINDOW and added a
    // second scrollbar.
    <div className="relative flex h-[var(--vvh,100dvh)] flex-col overflow-x-hidden overflow-y-auto">
      {/* The app's name, small, so each screen's own title ("How to play",
          "Game over") is the clear headline. shrink-0: never squashed.
          sticky + bg-background: stays at the top while the screen scrolls
          under it. */}
      <header className="sticky top-0 z-10 shrink-0 border-b-2 border-foreground bg-background md:border-b-0">
        {/* The same column as the screen below (max-w-xl + px-6). From md: up
            the ink line moves from the header (full width) to the inner row,
            so it ends where the column's content ends. */}
        <div className="mx-auto w-full max-w-xl px-6">
          <div className="flex h-16 items-center justify-between compact:h-12 md:border-b-2 md:border-foreground">
            <h1 className="flex">
              {/* The logo's wordmark: "Weld" in Fraunces Black with the W and d
                in emerald, the start and end letters welded into one word,
                just like an answer in the game. Read out as "Weld". */}
              <Link href="/">
                <WeldWordmark label={APP_NAME} className="h-6 compact:h-5" />
              </Link>
            </h1>
            {/* -mr-2.5: the last icon (not its 44px tap area) lines up with the
                column edge. From md: up the buttons carry a word and get 12px
                side padding (+2px border), so -mr-3.5 lines the last word up
                with the edge of the ink line instead. */}
            <div className="-mr-2.5 flex items-center md:-mr-3.5 md:gap-1">
              <Link
                href="/daily/archive"
                aria-label="Daily Weld archive"
                title="Daily Weld archive"
                className={ICON_BUTTON}
              >
                {/* A calendar: past days to play again. */}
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
                  <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
                  <path d="M3.5 10h17M8 3v4M16 3v4" />
                </svg>
                <span className={NAV_LABEL}>Archive</span>
              </Link>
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
                <span className={NAV_LABEL}>Stats</span>
              </Link>
              <ThemeToggle />
            </div>
          </div>
        </div>
      </header>

      {/* The screen area: takes the rest of the height (flex-1) and grows
          with its content; when that's taller than the window, the outer box
          scrolls. Full width on purpose, like the header. */}
      <main className="flex w-full flex-1 flex-col">
        {/* The column the screen lives in: centred, at most max-w-xl wide.
            flex-1: at least as tall as the screen area (the playing screen
            and the 3 · 2 · 1 fill it), and taller when the content needs it,
            which is when the outer box starts scrolling.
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
