// =============================================================================
// manifest.ts — the "web app manifest": a small JSON file that tells phones
// how to install the game like an app. Next.js serves it at
// /manifest.webmanifest and links it from every page automatically.
//
// The important fields:
//   name / short_name  the label under the home-screen icon
//   display            "standalone" = open WITHOUT the browser's address bar,
//                      so it looks and feels like a real app
//   start_url          the page that opens when you tap the icon
//   icons              the home-screen / install icons in public/icons/
//
// THE ICONS: the Weld logo's square icon (the W tile and the d tile, welded by
// a bead of rings) on the cream page colour. They're plain PNG files made by
// the logo kit (branding/make_kit.py, then the logo skill's export script;
// see branding/README.md). The browser-tab icons sit next to this file:
// favicon.ico, icon.svg and apple-icon.png (Next.js links those itself).
// =============================================================================

import type { MetadataRoute } from "next";
import { APP_DESCRIPTION, APP_NAME, BACKGROUND_LIGHT } from "@/lib/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: APP_NAME, // "Weld" easily fits under a home screen icon
    description: APP_DESCRIPTION,
    start_url: "/",
    display: "standalone",
    orientation: "portrait", // the game is designed for an upright phone
    background_color: BACKGROUND_LIGHT, // splash screen colour while it opens
    theme_color: BACKGROUND_LIGHT, // colour of the phone's status bar
    icons: [
      // "any" = shown as-is.
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      // "maskable" = the phone may crop it into a circle or squircle, so the
      // logo sits inside the middle 80% that's always kept.
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
