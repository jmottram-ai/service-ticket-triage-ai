import { test } from "node:test";
import assert from "node:assert/strict";
import { HOME_SCREEN_NAME } from "../src/brand.ts";
import { handleRequest } from "../src/index.ts";

const PROD = "https://triage.jmottram-ai.com", PREVIEW = "https://visual-service-ticket-triage-ai.jmottram-ai.workers.dev";
const ICONS: Record<string, string> = { "/apple-touch-icon.png": "180", "/icon-192.png": "192", "/icon-512.png": "512", "/icon-maskable-512.png": "maskable-512" };
const calls: string[] = [];
const hub = (async (u: string) => { calls.push(String(u)); return new Response(new Uint8Array([137, 80, 78, 71]), { headers: { "content-type": "image/png" } }); }) as unknown as typeof fetch;

test("head tags and manifest describe the home screen icon", async () => {
  const res = await handleRequest(new Request(PROD + "/"));
  assert.match(res.headers.get("content-security-policy")!, /manifest-src 'self'/);
  const html = await res.text();
  assert.ok(html.includes('<meta name="apple-mobile-web-app-title" content="' + HOME_SCREEN_NAME + '" />'));
  assert.ok(html.includes('<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=f2f521a1c406" />'));
  assert.ok(html.includes('<link rel="manifest" href="/manifest.webmanifest?v=443d23af364e" />'));
  assert.doesNotMatch(html, /web-app-capable|serviceWorker/);
  const m = await handleRequest(new Request(PROD + "/manifest.webmanifest"));
  assert.equal(m.headers.get("content-type"), "application/manifest+json");
  const j: any = await m.json();
  assert.deepEqual([j.name, j.short_name, j.display, j.start_url, j.scope], ["Service Coordinator", "Service Coord.", "browser", "/", "/"]);
  assert.equal(j.icons.length, 3);
});

test("icons come from fixed hub addresses; only a preview can use the preview hub", async () => {
  for (const [path, n] of Object.entries(ICONS)) {
    calls.length = 0;
    const r = await handleRequest(new Request(PROD + path + "?src=https://example.com"), hub, { HOME_ICONS_SOURCE: "preview" });
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("content-type"), "image/png");
    assert.equal(r.headers.get("cache-control"), "public, max-age=86400");
    await handleRequest(new Request(PREVIEW + path), hub, { HOME_ICONS_SOURCE: "preview" });
    await handleRequest(new Request(PREVIEW + path), hub);
    assert.deepEqual(calls, ["https://jmottram-ai.com", "https://visual-jmottram-ai-hub.jmottram-ai.workers.dev", "https://jmottram-ai.com"].map((o) => o + "/brand/home-icon-" + n + ".png"));
  }
  calls.length = 0;
  assert.equal((await handleRequest(new Request(PROD + "/icon-64.png"), hub)).status, 404);
  assert.equal(calls.length, 0);
});

test("a hub failure is an uncached 502", async () => {
  for (const f of [async () => new Response("no", { status: 404 }), async () => new Response("<html>", { headers: { "content-type": "text/html" } }), async () => { throw new Error("down"); }]) {
    const r = await handleRequest(new Request(PROD + "/icon-192.png"), f as unknown as typeof fetch);
    assert.equal(r.status, 502);
    assert.equal(r.headers.get("cache-control"), "no-store");
  }
});
