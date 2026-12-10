// =============================================================================
// daily/page.tsx — the Daily Weld ("/daily"): the same 7 pairs for everyone
// today, one word each, against one clock.
//
// This file is just the frame (the browser tab's title). The game itself is
// in DailyGame, which runs in the browser: it needs today's date on this
// device, the word lists, and the clock.
// =============================================================================

import type { Metadata } from "next";
import { AppShell } from "@/components/AppShell";
import { DailyGame } from "@/components/DailyGame";
import { APP_NAME } from "@/lib/brand";

export const metadata: Metadata = { title: `Daily Weld · ${APP_NAME}` };

export default function DailyPage() {
  return (
    <AppShell>
      <DailyGame />
    </AppShell>
  );
}
