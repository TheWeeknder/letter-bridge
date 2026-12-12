// =============================================================================
// page.tsx — the landing page ("/"): what the game is, and the ways in.
//
//   Daily Weld card    -> /daily    (today's puzzle, the same for everyone)
//   Play classic       -> /solo     (pick a mode: Classic, Survival or Sprint)
//   Play with friends  -> /friends  (create a room or join one with a code)
//
// The top follows Wordle's start screen: the picture (the logo's symbol), a
// big serif title, then a larger, full-strength description under it. It
// fits the screen without scrolling. Below it, for first-time visitors who
// scroll (HomeSections): "Ways to play", "Questions", and a closing "A new
// Weld every day" with Play and Share buttons; then the footer (SiteFooter):
// what Weld is, links, word-list credits.
//
// Almost nothing here needs the browser, so this page is plain HTML that
// loads instantly. The one exception is the buttons (HomeNav): the Daily Weld
// card reads today's date and your saved result once the page is open. The
// word lists only start downloading once you pick a mode.
// =============================================================================

import { AppShell } from "@/components/AppShell";
import { ClosingBlock, HomeFaq, WaysToPlay } from "@/components/HomeSections";
import { HomeNav } from "@/components/HomeNav";
import { SiteFooter } from "@/components/SiteFooter";
import { WeldSymbol } from "@/components/WeldLogo";

export default function Home() {
  return (
    <AppShell footer={<SiteFooter />}>
      {/* compact:pt-5: on phones the column's top padding shrinks to 12px
          (the playing screen needs the room). The page is now taller than the
          screen, so nothing centres it; these 20px give the tiles the same
          32px from the header line they get on bigger screens. */}
      <section className="flex w-full flex-col items-center gap-10 text-center compact:pt-5">
        {/* The logo's symbol: the start letter W and the end letter d on two
            tiles, welded together by a bead of rings. The game at a glance. */}
        <WeldSymbol className="w-48" />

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
        <WaysToPlay />
        <HomeFaq />
        <ClosingBlock />
      </div>
    </AppShell>
  );
}
