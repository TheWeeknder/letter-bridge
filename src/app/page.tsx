// =============================================================================
// page.tsx — the landing page ("/"): what the game is, and two ways in.
//
//   Play solo          -> /solo     (pick a mode: Streak or Sprint, and go)
//   Play with friends  -> /friends  (create a room or join one with a code)
//
// The layout follows Wordle's start screen: the picture (our "A … e" tiles),
// a big serif title, then a larger, full-strength description under it.
//
// Nothing here needs the browser, so this page is plain HTML that loads
// instantly. The word lists only start downloading once you pick a mode.
// =============================================================================

import { AppShell } from "@/components/AppShell";
import { LetterTile } from "@/components/LetterPair";
import { LinkButton } from "@/components/ui";

export default function Home() {
  return (
    <AppShell>
      <section className="flex w-full flex-col items-center gap-10 text-center">
        {/* The "A … e" idea at a glance, with the same tiles as the game screen:
            two emerald stamps, tilted a little in opposite directions, like
            stickers slapped on by hand. */}
        <div className="flex items-center gap-4" aria-hidden>
          <LetterTile letter="A" size="small" accent className="-rotate-6" />
          <span className="text-2xl font-bold">…</span>
          <LetterTile letter="e" size="small" accent className="rotate-3" />
        </div>

        {/* Not ScreenHeader: this description is bigger and brighter than its
            grey subtitle. text-balance keeps the lines an even length. */}
        <header className="flex flex-col items-center gap-4">
          {/* text-wordmark (44px), a size up from the usual 40px screen title:
              this is the front door, so the title leads like Wordle's does. */}
          <h2 className="font-display text-wordmark">How to play</h2>
          <p className="max-w-sm text-xl text-balance">
            Type a word that <strong className="text-accent-text">starts</strong> with the first letter and{" "}
            <strong className="text-accent-text">ends</strong> with the second.
          </p>
        </header>

        <nav className="flex w-full max-w-xs flex-col gap-3" aria-label="Choose a mode">
          <LinkButton href="/solo">Play solo</LinkButton>
          <LinkButton href="/friends" variant="secondary">
            Play competitive
          </LinkButton>
        </nav>
      </section>
    </AppShell>
  );
}
