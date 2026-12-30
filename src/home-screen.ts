/** Home screen icon and manifest. The icon images live on the hub and are passed through from there. */
import { APP_NAME, HOME_SCREEN_NAME } from "./brand.ts";

const NAVY = "#0a1120";
const HUB = "https://jmottram-ai.com";
const HUB_PREVIEW = "https://visual-jmottram-ai-hub.jmottram-ai.workers.dev";
const ICONS = new Map([
  ["/apple-touch-icon.png", "/brand/home-icon-180.png"],
  ["/icon-192.png", "/brand/home-icon-192.png"],
  ["/icon-512.png", "/brand/home-icon-512.png"],
  ["/icon-maskable-512.png", "/brand/home-icon-maskable-512.png"],
]);
const BASE = { "strict-transport-security": "max-age=31536000; includeSubDomains", "x-content-type-options": "nosniff" };

export const HOME_SCREEN_HEAD = [
  '<meta name="theme-color" content="' + NAVY + '" />',
  '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=f2f521a1c406" />',
  '<link rel="manifest" href="/manifest.webmanifest?v=443d23af364e" />',
  '<meta name="apple-mobile-web-app-title" content="' + HOME_SCREEN_NAME.replace(/&/g, "&amp;").replace(/"/g, "&quot;") + '" />',
].join("\n") + "\n";

export const MANIFEST = JSON.stringify({
  name: APP_NAME,
  short_name: HOME_SCREEN_NAME,
  start_url: "/",
  scope: "/",
  display: "browser",
  theme_color: NAVY,
  background_color: NAVY,
  icons: [
    { src: "/icon-192.png?v=ae618ac2fb01", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/icon-512.png?v=b567028a37b0", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "/icon-maskable-512.png?v=dda8edbd80b0", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ],
}, null, 2) + "\n";

/** The preview hub is used only when that setting is on and the request came in on a preview address. */
export function iconOrigin(hostname: string, setting?: string): string {
  return setting === "preview" && hostname.toLowerCase().endsWith("-service-ticket-triage-ai.jmottram-ai.workers.dev") ? HUB_PREVIEW : HUB;
}

const failed = () => new Response("Bad gateway", { status: 502, headers: { ...BASE, "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });

export async function homeScreenResponse(request: Request, url: URL, fetchImpl?: typeof fetch, setting?: string): Promise<Response | null> {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const head = request.method === "HEAD";
  if (url.pathname === "/manifest.webmanifest")
    return new Response(head ? null : MANIFEST, { headers: { ...BASE, "content-type": "application/manifest+json", "cache-control": "public, max-age=3600" } });
  const path = ICONS.get(url.pathname);
  if (!path) return null;
  try {
    const res = await (fetchImpl ?? fetch)(iconOrigin(url.hostname, setting) + path, { redirect: "manual" });
    if (res.status !== 200 || !(res.headers.get("content-type") || "").startsWith("image/png")) return failed();
    const body = await res.arrayBuffer();
    return new Response(head ? null : body, { headers: { ...BASE, "content-type": "image/png", "cache-control": "public, max-age=86400" } });
  } catch {
    return failed();
  }
}
