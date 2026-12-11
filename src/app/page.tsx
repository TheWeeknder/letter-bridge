// =============================================================================
// page.tsx — the landing page ("/"): what the game is, and the ways in.
//
//   Daily Weld card    -> /daily    (today's puzzle, the same for everyone)
//   Play solo          -> /solo     (pick a mode: Relaxed, Survival or Sprint)
//   Play competitive   -> /friends  (create a room or join one with a code)
//
// The top follows Wordle's start screen: the picture (our "A … e" tiles), a
// big serif title, then a larger, full-strength description under it. It
// fits the screen without scrolling. Below it, for first-time visitors who
// scroll (HomeSections): "How it works", "Questions", and a closing "A new
// Weld every day" with Play and Share buttons; then the footer (SiteFooter):
// what Weld is, links, word-list credits.
//
// Almost nothing here needs the browser, so this page is plain HTML that
// loads instantly. The one exception is the buttons (HomeNav): the Daily Weld
// card reads today's date and your saved result once the page is open. The
// word lists only start downloading once you pick a mode.
// =============================================================================

import { AppShell } from "@/components/AppShell";
import { ClosingBlock, HomeFaq, HowItWorks } from "@/components/HomeSections";
import { HomeNav } from "@/components/HomeNav";
import { LetterTile } from "@/components/LetterPair";
import { SiteFooter } from "@/components/SiteFooter";

export default function Home() {
  return (
    <AppShell footer={<SiteFooter />}>
      {/* compact:pt-5: on phones the column's top padding shrinks to 12px
          (the playing screen needs the room). The page is now taller than the
          screen, so nothing centres it; these 20px give the tiles the same
          32px from the header line they get on bigger screens. */}
      <section className="flex w-full flex-col items-center gap-10 text-center compact:pt-5">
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

        <HomeNav />
      </section>

      {/* Below the fold: only seen when you scroll. A bit more space above
          it, so it reads as a new part of the page. */}
      <div className="mt-8 flex w-full flex-col gap-10">
        <HowItWorks />
        <HomeFaq />
        <ClosingBlock />
      </div>
    </AppShell>
  );
}
