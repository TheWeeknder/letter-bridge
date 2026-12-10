"use client";
// =============================================================================
// useSecondsUntilTomorrow.ts — whole seconds until midnight on this device
// (when the next Daily Weld appears), ticking once a second.
//
// Read with useSyncExternalStore, like useToday: the clock lives outside
// React. The value is a plain number, so React only re-renders when the
// second actually changes. On the server (pages are built ahead of time,
// where there's no "now") it's null.
// =============================================================================

import { useSyncExternalStore } from "react";
import { secondsUntilTomorrow } from "@/lib/browser/statsStore";

function subscribe(onChange: () => void): () => void {
  const id = setInterval(onChange, 1000);
  return () => clearInterval(id);
}

export function useSecondsUntilTomorrow(): number | null {
  return useSyncExternalStore(subscribe, () => secondsUntilTomorrow(), () => null);
}
