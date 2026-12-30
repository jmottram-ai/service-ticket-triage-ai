import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { handleRequest } from "../src/index.ts";

const file = (name: string) => readFileSync(new URL("../public/" + name, import.meta.url));
const sha = (name: string) => createHash("sha256").update(file(name)).digest("hex").slice(0, 12);
const types: Record<string, string> = {
  "favicon.ico": "image/x-icon",
  "favicon.svg": "image/svg+xml",
  "favicon-32x32.png": "image/png",
  "favicon-16x16.png": "image/png",
};
const env = { ASSETS: { async fetch(req: Request) {
  const name = new URL(req.url).pathname.slice(1);
  return types[name] ? new Response(file(name), { headers: { "content-type": types[name] } }) : new Response(null, { status: 404 });
} } };

test("favicon links use the current emblem in SVG, ICO, 16px PNG and 32px PNG", async () => {
  const html = await (await handleRequest(new Request("https://triage.jmottram-ai.com/"))).text();
  const icons = [...html.matchAll(/<link rel="icon"[^>]*>/g)].map(m => m[0]);
  assert.equal(icons.length, 4);
  assert.ok(!icons.some(x => x.includes("data:image")));
  for (const [name, type] of Object.entries(types)) {
    const href = "/" + name + "?v=" + sha(name);
    assert.ok(icons.some(x => x.includes('href="' + href + '"')), href);
    for (const host of ["triage.jmottram-ai.com", "seo-basics-service-ticket-triage-ai.jmottram-ai.workers.dev"]) {
      const res = await handleRequest(new Request("https://" + host + href), undefined, env);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get("content-type"), type);
      if (host.endsWith("workers.dev")) assert.match(res.headers.get("x-robots-tag") || "", /noindex/);
    }
  }
  assert.ok(icons.some(x => x.includes('type="image/png" sizes="32x32"')));
  const emblem = file("favicon.svg").toString();
  assert.ok(!emblem.includes("<text"));
  assert.match(emblem, /#38BDF8/i);
  const png = file("favicon-32x32.png");
  assert.equal(png.readUInt32BE(16), 32);
  assert.equal(png.readUInt32BE(20), 32);
  assert.equal(file("favicon.ico").readUInt16LE(2), 1);
  const preview = file("og-preview.png");
  assert.equal(preview.readUInt32BE(16), 1200);
  assert.equal(preview.readUInt32BE(20), 630);
  const social = [...html.matchAll(/<meta (?:property="og:image"|name="twitter:image") content="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(social, Array(2).fill("https://triage.jmottram-ai.com/og-preview.png?v=" + sha("og-preview.png")));
});
