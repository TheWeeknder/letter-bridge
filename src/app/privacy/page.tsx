// =============================================================================
// privacy/page.tsx — "Privacy" ("/privacy"): everything Weld keeps about you,
// and where, in plain words. Linked from the home page's footer.
//
// It's short on purpose: Weld has no accounts, no ads and no cookies, so
// there are only five things to explain (visitor counts, what's saved on
// your device, the daily board, rooms with friends, and what we don't do),
// plus how to get in touch.
//
// KEEP IT TRUE: if the game ever starts saving or sending something new
// (a new analytics tool, accounts, emails...), update this page and its
// "Last updated" date in the same change. The facts below come from:
//   analytics     src/app/layout.tsx (Cloudflare Web Analytics, no cookies)
//   daily board   party/dailyBoard.ts (stores a hash of day + IP, never the
//                 IP; the board is deleted DAILY_BOARD_KEEP_DAYS later)
//   rooms         party/server.ts (memory only, nothing stored)
//
// Plain HTML, no browser code: the whole page is built once, ahead of time.
// =============================================================================

import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { BackLink, FOCUS_RING, ScreenHeader, SectionHeading } from "@/components/ui";
import { APP_NAME, CONTACT_EMAIL } from "@/lib/brand";
import { DAILY_BOARD_KEEP_DAYS } from "@/lib/multiplayer/config";

export const metadata: Metadata = { title: `Privacy · ${APP_NAME}` };

/** Change this whenever the page's facts change. */
const LAST_UPDATED = "December 11, 2026";

/** One part of the page: a heading and a short paragraph. */
function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <SectionHeading>{title}</SectionHeading>
      <p className="text-base">{children}</p>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <AppShell>
      <div className="flex w-full flex-col items-center gap-8">
        <ScreenHeader title="Privacy" subtitle={`Last updated: ${LAST_UPDATED}`} />

        <div className="flex w-full flex-col gap-6">
          <p className="text-lg">
            {APP_NAME} is a free word game with no accounts, no ads and no cookies. Here&apos;s everything it keeps, and
            where.
          </p>

          <Part title="Visitor counts">
            We use Cloudflare Web Analytics to count page views and visits, so we know if people are playing. It sets no
            cookies, doesn&apos;t follow you around other websites, and doesn&apos;t tell us who you are.
          </Part>

          <Part title="Saved on your device">
            Your results (including your best scores in the Daily {APP_NAME} archive), streak, high scores, stats, theme
            and nickname are saved in this browser, on this device only. They don&apos;t leave it, except for what&apos;s
            described below. Archive games are never sent anywhere. Clearing your browser&apos;s site data
            deletes them.
          </Part>

          <Part title={`The Daily ${APP_NAME} board`}>
            When you finish your first Daily {APP_NAME} run of the day, your nickname (or &ldquo;Anonymous&rdquo;), your
            words and your score are sent to our server for that day&apos;s board. To stop anyone flooding the board, the
            server also keeps a scrambled code made from your IP address, never the address itself. Each day&apos;s board
            is deleted for good {DAILY_BOARD_KEEP_DAYS} days later.
          </Part>

          <Part title="Playing with friends">
            In a live room, your nickname and scores are shown to the other players in that room. Nothing is saved: a
            room is gone once everyone has left.
          </Part>

          <Part title="What we don't do">
            No accounts, no email sign-ups, no ads and no cookies. We never sell or share anything about you.
          </Part>

          <Part title="Contact">
            Questions about your privacy? Email{" "}
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className={`rounded-sm font-semibold whitespace-nowrap underline underline-offset-2 ${FOCUS_RING}`}
            >
              {CONTACT_EMAIL}
            </a>
            .
          </Part>
        </div>

        <BackLink />
      </div>
    </AppShell>
  );
}
