// =============================================================================
// daily/archive/page.tsx — the Daily Weld archive ("/daily/archive"): every
// puzzle so far, newest first, each one free to play again.
//
// This file is just the frame (the browser tab's title). The list is in
// DailyArchive, which runs in the browser: it needs today's date on this
// device and your saved results.
// =============================================================================

import type { Metadata } from "next";
import { AppShell } from "@/components/AppShell";
import { DailyArchive } from "@/components/DailyArchive";
import { APP_NAME } from "@/lib/brand";

export const metadata: Metadata = { title: `Daily Weld archive · ${APP_NAME}` };

export default function DailyArchivePage() {
  return (
    <AppShell>
      <DailyArchive />
    </AppShell>
  );
}
