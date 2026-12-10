// =============================================================================
// partyHost.ts — where the room server is, for every part of the game that
// talks to it: multiplayer rooms (WebSocket, useRoom) and the Daily Weld's
// global board (plain web requests, dailyBoardApi).
//
// NEXT_PUBLIC_PARTY_HOST (e.g. letter-bridge-rooms.you.workers.dev) once
// deployed; it's baked in when the site is built. Without it, port 8787 on
// the same machine the page came from, which is where `npm run party:dev`
// listens (so phones on the same Wi-Fi find it too).
// =============================================================================

/** The room server's address: host and port, no protocol. */
export function partyHost(): string {
  if (process.env.NEXT_PUBLIC_PARTY_HOST) return process.env.NEXT_PUBLIC_PARTY_HOST;
  // During the server render there's no window; requests only happen in the browser anyway.
  return typeof window === "undefined" ? "localhost:8787" : `${window.location.hostname}:8787`;
}

/**
 * A full web address on the room server, e.g. partyHttpUrl("/parties/daily-board/2026-12-10").
 * The deployed server is always https; the local one is plain http.
 */
export function partyHttpUrl(path: string): string {
  const secure = Boolean(process.env.NEXT_PUBLIC_PARTY_HOST);
  return `${secure ? "https" : "http"}://${partyHost()}${path}`;
}
