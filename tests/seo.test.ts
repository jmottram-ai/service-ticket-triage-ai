import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { handleRequest } from "../src/index.ts";

test("workers.dev hosts send X-Robots-Tag: noindex on all responses and Link canonical on /", async () => {
  for (const path of ["/", "/robots.txt", "/sitemap.xml", "/favicon.ico", "/api/health", "/does-not-exist"]) {
    const res = await handleRequest(new Request(`https://seo-basics-service-ticket-triage-ai.jmottram-ai.workers.dev${path}`));
    assert.match(res.headers.get("x-robots-tag") || "", /noindex/i, `missing noindex on ${path}`);
  }
  const page = await handleRequest(new Request("https://seo-basics-service-ticket-triage-ai.jmottram-ai.workers.dev/?account=A-001"));
  assert.equal(page.headers.get("link"), '<https://triage.jmottram-ai.com/>; rel="canonical"');
  const prod = await handleRequest(new Request("https://triage.jmottram-ai.com/"));
  assert.equal(prod.headers.get("x-robots-tag"), null, "custom domain must not send X-Robots-Tag");
});

test("/index.html 301-redirects to / and /favicon.ico returns 200", async () => {
  const redir = await handleRequest(new Request("https://triage.jmottram-ai.com/index.html"));
  assert.equal(redir.status, 301);
  assert.equal(redir.headers.get("location"), "/");
  const fav = await handleRequest(new Request("https://triage.jmottram-ai.com/favicon.ico"), undefined, { ASSETS: { fetch: async () => new Response(readFileSync(new URL("../public/favicon.ico", import.meta.url)), { headers: { "content-type": "image/x-icon" } }) } });
  assert.equal(fav.status, 200);
  assert.match(fav.headers.get("content-type") || "", /image\/x-icon/);
});

test("canonical has no query string, head tags meet length limits, JSON-LD is valid, and Referrer-Policy is strict-origin-when-cross-origin", async () => {
  for (const q of ["", "?account=A-001", "?from=map", "?utm_source=x"]) {
    const res = await handleRequest(new Request(`https://triage.jmottram-ai.com/${q}`));
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
    const html = await res.text();
    const m = html.match(/<link rel="canonical" href="([^"]+)" \/>/);
    assert.ok(m, "missing canonical");
    assert.equal(m[1], "https://triage.jmottram-ai.com/");
    assert.ok(!m[1].includes("?"), "canonical must not contain query string");
  }
  const html = await (await handleRequest(new Request("https://triage.jmottram-ai.com/"))).text();
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1] || "";
  const desc = html.match(/<meta name="description" content="([^"]+)" \/>/)?.[1] || "";
  assert.ok(title.length <= 60, `title too long: ${title.length}`);
  assert.ok(desc.length <= 155, `desc too long: ${desc.length}`);
  assert.ok(html.includes('href="https://jmottram-ai.com/tools/service-ticket-triage/"'), "missing How this works link");
  assert.ok(html.includes('<link rel="icon"'), "missing inline icon link");
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] || "{}");
  assert.equal(ld["@type"], "SoftwareApplication");
  assert.equal(ld.url, "https://triage.jmottram-ai.com/");
  assert.equal(ld.name, "Service Coordinator");
  assert.equal(ld.alternateName, "Service Ticket Triage");
  assert.match(desc, /service ticket triage/);
});
