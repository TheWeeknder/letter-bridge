// =============================================================================
// SiteFooter — the strip at the very bottom of the home page.
//
//   Weld is a free word game: …  No account or download needed.
//   Ways to play · Questions · Daily Weld · Stats · Privacy
//   Word lists: ENABLE (public domain), SCOWL © Kevin Atkinson, Wiktionary …
//   Made by JP
//
// It mirrors the top bar: full width, with the same 2px ink line (above it
// here, under the top bar). AppShell draws it below the page's column, inside
// the scroll area, so it scrolls with the page. Only the home page has one;
// the game screens stay clean.
//
// WHY the word-list credits: the dictionary the game sends to your browser
// includes Wiktionary words, whose license (CC BY-SA 4.0) asks for credit,
// and SCOWL's license asks to keep its copyright notice. data/SOURCES.md has
// the details.
// =============================================================================

import type { ReactNode } from "react";
import { APP_NAME } from "@/lib/brand";
import { FOCUS_RING } from "./ui";

const LINK = `rounded-sm font-semibold underline-offset-4 hover:underline ${FOCUS_RING}`;

/** The links, with a "·" between them (hidden from screen readers). */
const LINKS: { href: string; label: string }[] = [
  { href: "#ways-to-play", label: "Ways to play" },
  { href: "#faq", label: "Questions" },
  { href: "/daily", label: `Daily ${APP_NAME}` },
  { href: "/stats", label: "Stats" },
  { href: "/privacy", label: "Privacy" },
];

/** A link out to a license page, opened in a new tab. */
function External({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={`underline underline-offset-2 ${FOCUS_RING}`}>
      {children}
    </a>
  );
}

export function SiteFooter() {
  return (
    <footer className="shrink-0 border-t-2 border-foreground">
      <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 px-6 py-8 text-center text-sm">
        <p className="max-w-md text-balance">
          {APP_NAME} is a free word game: type a word that starts and ends with the given letters. Play Classic, take on
          the Daily {APP_NAME}, or race your friends live. No account or download needed.
        </p>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
            {LINKS.map((link, i) => (
              <li key={link.href} className="flex items-center gap-2">
                {i > 0 && (
                  <span className="text-muted" aria-hidden>
                    ·
                  </span>
                )}
                {/* Plain <a>: two of these jump within this page (#…). */}
                <a href={link.href} className={LINK}>
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <p className="max-w-md text-xs text-balance text-muted">
          Word lists: ENABLE (public domain), SCOWL © Kevin Atkinson (
          <External href="http://wordlist.aspell.net">wordlist.aspell.net</External>) and Wiktionary contributors (
          <External href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</External>).
        </p>
        <p className="font-semibold">Made by JP</p>
      </div>
    </footer>
  );
}
