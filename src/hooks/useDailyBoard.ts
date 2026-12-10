"use client";
// =============================================================================
// useDailyBoard.ts — the Daily Weld's global board for one day, for the
// results screen and the home card.
//
//   status   "loading" -> "ready" (we have the board) or "unavailable" (the
//            server can't be reached; the rest of the daily works as normal)
//   view     the board as this device sees it (see BoardView)
//   submit   hand in the official run once its Start was noted by the server
//   rename   set your public name on the board
//
// The board is fetched when the screen appears, and again whenever the tab
// comes back into view (other players keep finishing during the day).
// Answers can arrive out of order (a slow fetch after a quick submit), so
// each request gets a number and only an answer NEWER than the one on screen
// replaces it.
// =============================================================================

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchBoard, renameOnBoard, submitRun } from "@/lib/browser/dailyBoardApi";
import type { BoardView } from "@/lib/multiplayer/dailyBoard";

export type BoardStatus = "loading" | "ready" | "unavailable";

/** What handing in the run ended with, when it didn't simply work. */
export type SubmitProblem = "offline" | "refused" | null;

export interface UseDailyBoardResult {
  status: BoardStatus;
  view: BoardView | null;
  submitProblem: SubmitProblem; // "offline": the run couldn't be sent; "refused": the board said no
  /** Send the official run; `started` = the promise from startRun (true if the server noted the Start). */
  submit: (started: Promise<boolean>, run: { name: string; words: (string | null)[]; skipped: number[] }) => void;
  /** Set your public name. Resolves to "ok", "rejected" (not allowed) or "failed". */
  rename: (name: string) => Promise<"ok" | "rejected" | "failed">;
}

const SUBMIT_TRIES = 3;
const RETRY_DELAY_MS = 1500;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface Loaded {
  day: string;
  status: Exclude<BoardStatus, "loading">;
  view: BoardView | null;
}

/** The board for `day`, fetched only while `enabled` (e.g. once there's a result to show). */
export function useDailyBoard(day: string | null, enabled: boolean): UseDailyBoardResult {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [submitProblem, setSubmitProblem] = useState<SubmitProblem>(null);

  // Request numbers: `sent` counts requests, `shown` is the newest one on screen.
  const sentRef = useRef(0);
  const shownRef = useRef(0);
  const nextRequest = useCallback(() => ++sentRef.current, []);
  const show = useCallback((request: number, next: Loaded) => {
    if (request < shownRef.current) return; // an older answer than the one on screen
    shownRef.current = request;
    setLoaded(next);
  }, []);

  // --- Fetch now, and again when the tab comes back into view ---------------
  useEffect(() => {
    if (!day || !enabled) return;
    let cancelled = false;
    const load = () => {
      const request = nextRequest();
      return fetchBoard(day)
        .then((view) => {
          if (!cancelled) show(request, { day, status: "ready", view });
        })
        .catch(() => {
          // Keep a board we already have; only say "unavailable" if we never got one.
          if (!cancelled) setLoaded((old) => (old?.day === day && old.view ? old : { day, status: "unavailable", view: null }));
        });
    };
    void load();
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [day, enabled, nextRequest, show]);

  const submit = useCallback<UseDailyBoardResult["submit"]>(
    (started, run) => {
      if (!day) return;
      setSubmitProblem(null);
      void (async () => {
        if (!(await started)) return; // the server never saw the Start: not on the board (the view says why)
        for (let attempt = 1; attempt <= SUBMIT_TRIES; attempt++) {
          try {
            const request = nextRequest();
            const result = await submitRun(day, run);
            if (result.ok) {
              show(request, { day, status: "ready", view: result.view });
            } else {
              // Too late, already handed in, or not accepted: show the board as it stands.
              setSubmitProblem("refused");
              const again = nextRequest();
              const view = await fetchBoard(day).catch(() => null);
              if (view) show(again, { day, status: "ready", view });
            }
            return;
          } catch {
            if (attempt < SUBMIT_TRIES) await wait(RETRY_DELAY_MS); // a network blip: try again
          }
        }
        setSubmitProblem("offline");
      })();
    },
    [day, nextRequest, show],
  );

  const rename = useCallback<UseDailyBoardResult["rename"]>(
    async (name) => {
      if (!day) return "failed";
      try {
        const request = nextRequest();
        const result = await renameOnBoard(day, name);
        if (!result.ok) return "failed";
        show(request, { day, status: "ready", view: result.view });
        return result.nameRejected ? "rejected" : "ok";
      } catch {
        return "failed";
      }
    },
    [day, nextRequest, show],
  );

  const current = loaded?.day === day ? loaded : null;
  return {
    status: current?.status ?? "loading",
    view: current?.view ?? null,
    submitProblem,
    submit,
    rename,
  };
}
