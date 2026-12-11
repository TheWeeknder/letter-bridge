"use client";
// =============================================================================
// ShareGameButton — "Share Weld": sends a friend a one-line pitch and the
// site's address (the home page's "Enjoying Weld? Send it to a friend.").
//
// It's the daily's ShareButton with a different label: on phones it opens
// the share sheet, elsewhere it copies the text and says "Copied!".
//
// "use client": the address (window.location.origin) only exists in the
// browser, so the text is worked out when the button is pressed. That way
// it's right on any domain (the live site, a preview, localhost).
// =============================================================================

import { APP_DESCRIPTION, APP_NAME } from "@/lib/brand";
import { ShareButton } from "./ShareButton";

export function ShareGameButton() {
  return (
    <ShareButton
      label={`Share ${APP_NAME}`}
      variant="secondary"
      text={() => `${APP_NAME}: ${APP_DESCRIPTION}\n${window.location.origin}`}
    />
  );
}
