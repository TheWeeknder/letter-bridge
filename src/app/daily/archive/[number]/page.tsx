// =============================================================================
// daily/archive/[number]/page.tsx — one past Daily Weld, e.g.
// /daily/archive/1 for Daily Weld #1. Archive games never count.
//
// The puzzle number is only known when someone visits, so (with Cache
// Components on) it's read inside <Suspense>, like room/[code]. The game
// itself (checking the number, playing, the results) is DailyArchiveGame.
// `key`: a different puzzle always starts from a fresh screen, never with
// the last puzzle's result still showing.
// =============================================================================

import type { Metadata } from "next";
import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { DailyArchiveGame } from "@/components/DailyArchiveGame";
import { APP_NAME } from "@/lib/brand";

export const metadata: Metadata = { title: `Daily Weld archive · ${APP_NAME}` };

export default function DailyArchivePuzzlePage({ params }: PageProps<"/daily/archive/[number]">) {
  return (
    <AppShell>
      <Suspense fallback={<p className="text-muted">Loading the puzzle…</p>}>
        {params.then(({ number }) => (
          <DailyArchiveGame key={number} number={number} />
        ))}
      </Suspense>
    </AppShell>
  );
}
