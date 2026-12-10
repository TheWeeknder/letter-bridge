"use client";
// =============================================================================
// useProperNouns.ts — the names list ("slovenia", "april"…) for the Daily
// Weld, which keeps names out of its targets and revealed best words.
//
// Same shape as useWordData: `names` is null until it's downloaded. If the
// download fails we show an error instead of carrying on without the list,
// because then this player's targets could differ from everyone else's.
// =============================================================================

import { useEffect, useState } from "react";
import { loadProperNouns } from "@/lib/browser/loadWordData";

export interface UseProperNounsResult {
  names: Set<string> | null;
  error: string | null;
}

export function useProperNouns(): UseProperNounsResult {
  const [names, setNames] = useState<Set<string> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false; // the page went away before the download finished
    loadProperNouns()
      .then((result) => {
        if (!cancelled) setNames(result);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { names, error };
}
