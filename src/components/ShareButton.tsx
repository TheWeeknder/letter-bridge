"use client";
// =============================================================================
// ShareButton — shares today's official Daily Weld result as the spoiler-free
// text from shareText() (puzzle number, points, one square per pair, the
// link). No words or letters, so it can't spoil the puzzle for friends.
//
// On phones it opens the phone's own share sheet (navigator.share), so you
// can send it straight to a chat. Elsewhere (or if the share sheet isn't
// there) it copies the text, and the button says "Copied!" (or "Couldn't
// copy") for a moment. The button is all you see: no line under it, so it sits
// the same 12px from the next button as any other pair of buttons. Screen
// readers hear a fuller message from a hidden status line.
//
// The home page reuses it to share the game itself (ShareGameButton): then
// `label` / `variant` change the button, and `text` is a function, so the
// site's address is only read when the button is pressed (in the browser).
// =============================================================================

import { useRef, useState } from "react";
import { Button } from "./ui";

type Status = "idle" | "copied" | "failed";

export function ShareButton({
  text,
  label = "Share result",
  variant = "primary",
}: {
  text: string | (() => string); // a function: worked out when pressed
  label?: string;
  variant?: "primary" | "secondary";
}) {
  const [status, setStatus] = useState<Status>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Show "Copied!" (or the failure) for 2 seconds. */
  function flash(next: Status) {
    setStatus(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus("idle"), 2000);
  }

  async function share() {
    const message = typeof text === "function" ? text() : text;
    // A touch screen with a share sheet: use it. (Desktop browsers can have
    // one too, but copying is what people expect there.)
    const phone = window.matchMedia("(pointer: coarse)").matches;
    if (phone && typeof navigator.share === "function") {
      try {
        await navigator.share({ text: message });
        return;
      } catch (error) {
        // The player closed the share sheet: that's fine, do nothing.
        if (error instanceof DOMException && error.name === "AbortError") return;
        // Anything else: fall back to copying.
      }
    }
    try {
      await navigator.clipboard.writeText(message);
      flash("copied");
    } catch {
      flash("failed");
    }
  }

  return (
    <>
      <Button className="w-full" variant={variant} onClick={share}>
        {status === "copied" ? "Copied!" : status === "failed" ? "Couldn't copy" : label}
      </Button>
      {/* Hidden, but announced to screen readers when it changes. */}
      <span role="status" className="sr-only">
        {status === "failed" ? "Couldn't copy. Try again?" : status === "copied" ? "Copied. Paste it anywhere to share." : ""}
      </span>
    </>

  );
}
