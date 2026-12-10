// =============================================================================
// stats/page.tsx — "Your stats" ("/stats"): games played, day streaks, pairs
// skipped and words per game, for every solo mode (tabs) or all together.
//
// This file is just the frame (title, back link). The tabs and numbers are in
// StatsScreen, which runs in the browser because the stats are saved there
// (localStorage, on this device only).
// =============================================================================

import type { Metadata } from "next";
import { AppShell } from "@/components/AppShell";
import { StatsScreen } from "@/components/StatsScreen";
import { BackLink, ScreenHeader } from "@/components/ui";
import { APP_NAME } from "@/lib/brand";

export const metadata: Metadata = { title: `Your stats · ${APP_NAME}` };

export default function StatsPage() {
  return (
    <AppShell>
      <section className="flex w-full flex-col items-center gap-8 text-center">
        <ScreenHeader title="Your stats" subtitle="Solo games on this device." />
        <StatsScreen />
        <BackLink />
      </section>
    </AppShell>
  );
}
