// =============================================================================
// layout.tsx — the HTML "frame" around every page: fonts, <html>, <body>.
//
// FONT CHOICE: the game shows the START letter in uppercase and the END letter
// in lowercase, so an uppercase "I" and a lowercase "l" can appear side by
// side. In many fonts (Arial, Geist…) both are just a plain vertical bar.
// Atkinson Hyperlegible Next was designed by the Braille Institute so that
// look-alike characters (I / l / 1, O / 0) are always distinct: its "I" has
// serifs (bars top and bottom) and its "l" has a curved tail.
// Headings and big numbers use Shippori Mincho (`font-display`), a calm
// serif; see DESIGN.md.
//
// LIGHT/DARK: colours follow the device unless the player picked one with the
// switch in the top bar. That choice is saved in localStorage, which the
// server can't see, so a tiny inline script in <head> puts it on <html>
// (data-theme) before the first paint: no flash of the wrong colours.
// suppressHydrationWarning is there because that script changes <html> before
// React hydrates. See lib/browser/theme.ts.
//
// ANALYTICS: Cloudflare Web Analytics counts visits (pages, countries,
// devices, loading speed) without cookies, so no consent banner is needed.
// Its small script only loads when NEXT_PUBLIC_CF_BEACON_TOKEN is set (in
// Vercel, Production only), so local dev and preview builds send nothing.
// It loads after the page is usable, so it never slows the game down.
// =============================================================================

import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Shippori_Mincho } from "next/font/google";
import Script from "next/script";
import { VisualViewportSync } from "@/components/VisualViewportSync";
import { APP_DESCRIPTION, APP_NAME, BACKGROUND_DARK, BACKGROUND_LIGHT } from "@/lib/brand";
import { THEME_STORAGE_KEY } from "@/lib/browser/theme";
import "./globals.css";

// next/font downloads the font at build time and serves it from our own site,
// so there's no request to Google when players load the game.
// `variable` exposes it as a CSS variable that globals.css plugs into Tailwind.
const hyperlegible = Atkinson_Hyperlegible_Next({
  variable: "--font-hyperlegible",
  subsets: ["latin"],
});

// A serif for headings and big numbers only (Tailwind class `font-display`,
// see DESIGN.md). Body text and game letters stay in Atkinson.
// 500 is the normal heading weight; 700 is for `font-bold` (big numbers).
const shipporiMincho = Shippori_Mincho({
  variable: "--font-shippori-mincho",
  subsets: ["latin"],
  weight: ["500", "700"],
});

// Text for the browser tab, search results and link previews.
export const metadata: Metadata = {
  title: APP_NAME,
  description: APP_DESCRIPTION,
  // iPhones: when opened from the home screen, show the game full-screen
  // (no Safari bars), with this name under the icon.
  appleWebApp: { capable: true, title: APP_NAME },
};

// How the page fits the phone screen.
// themeColor tints the phone's status bar / browser bar to match the page,
// with a separate colour when the phone is in dark mode.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: BACKGROUND_LIGHT },
    { media: "(prefers-color-scheme: dark)", color: BACKGROUND_DARK },
  ],
};

// Runs before the page is drawn. Only a saved "light" or "dark" is applied;
// anything else (or blocked storage) leaves the device's setting in charge.
const THEME_SCRIPT = `try{var t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

// Cloudflare Web Analytics site token (see the header comment). Baked in at
// build time; empty means analytics is off.
const CF_BEACON_TOKEN = process.env.NEXT_PUBLIC_CF_BEACON_TOKEN;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${hyperlegible.variable} ${shipporiMincho.variable} antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      {/* No height or padding here on purpose: AppShell's outer box sets the
          page height (the visible screen height), so the page never grows
          taller than the screen and can't scroll. */}
      <body className="font-sans">
        <VisualViewportSync />
        {children}
        {CF_BEACON_TOKEN && (
          <Script
            src="https://static.cloudflareinsights.com/beacon.min.js"
            data-cf-beacon={JSON.stringify({ token: CF_BEACON_TOKEN })}
            strategy="afterInteractive"
          />
        )}
      </body>
    </html>
  );
}
