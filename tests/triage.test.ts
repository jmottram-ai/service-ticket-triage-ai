import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  SAMPLE_TICKETS,
  demoTriage,
  liveTriage,
  normalizeResult,
  extractJson,
  redactPii,
  matchSample,
  buildProviderRequest,
  PRIORITIES,
  CATEGORIES,
  TriageError,
} from "../src/triage.ts";
import { handleRequest } from "../src/index.ts";

const byId = (id: string) => {
  const s = SAMPLE_TICKETS.find((x) => x.id === id);
  assert.ok(s, "missing sample " + id);
  return s!;
};

test("sample dataset has 5 synthetic tickets and matches data/sample-tickets.json", () => {
  assert.equal(SAMPLE_TICKETS.length, 5);
  const onDisk = JSON.parse(readFileSync(new URL("../data/sample-tickets.json", import.meta.url), "utf8"));
  assert.deepEqual(onDisk, SAMPLE_TICKETS);
  for (const s of SAMPLE_TICKETS) {
    assert.ok(s.text.length > 50);
    assert.doesNotMatch(s.text, /@/, "samples should not contain email addresses");
  }
});

const expected: Record<string, { priority: string; category: string; equipment: string }> = {
  "skid-steer-hydraulic-leak": { priority: "P1", category: "Emergency Breakdown", equipment: "Skid Steer Loader" },
  "generator-alternator-failure": { priority: "P2", category: "Emergency Breakdown", equipment: "Standby Generator" },
  "backordered-seal-kit-quote": { priority: "P3", category: "Parts Quote", equipment: "Excavator" },
  "warranty-claim-inquiry": { priority: "P3", category: "Warranty", equipment: "Compact Track Loader" },
  "pm-schedule-request": { priority: "P3", category: "Preventive Maintenance", equipment: "Forklift" },
};

for (const [id, exp] of Object.entries(expected)) {
  test("demo triage classifies sample: " + id, () => {
    const r = demoTriage(byId(id).text);
    assert.equal(r.priority, exp.priority);
    assert.equal(r.category, exp.category);
    assert.equal(r.equipment.type, exp.equipment);
    assert.ok(PRIORITIES.includes(r.priority));
    assert.ok(CATEGORIES.includes(r.category));
    assert.ok(r.faultSummary.length > 10);
    assert.ok(r.recommendedNextAction.length > 10);
    assert.match(r.customerDraftReply, /Parts & Service Team$/);
    assert.ok(r.confidence > 0 && r.confidence <= 1);
  });
}

test("skid steer sample extracts unit, hours, and cylinder seal kit", () => {
  const r = demoTriage(byId("skid-steer-hydraulic-leak").text);
  assert.equal(r.equipment.unitId, "SS-214");
  assert.equal(r.equipment.hours, 1850);
  assert.ok(r.probableParts.some((p) => p.partNumber === "SK-7781"));
});

test("seal kit quote uses customer quantity and referenced part number", () => {
  const r = demoTriage(byId("backordered-seal-kit-quote").text);
  assert.equal(r.equipment.model, "EX-220");
  const kit = r.probableParts.find((p) => p.partNumber === "SK-7781");
  assert.ok(kit);
  assert.equal(kit!.quantity, 2);
  assert.match(kit!.notes, /referenced by customer/);
  assert.match(r.recommendedNextAction, /backorder/);
});

test("generator sample suggests alternator and reads hours-free text", () => {
  const r = demoTriage(byId("generator-alternator-failure").text);
  assert.ok(r.probableParts.some((p) => p.partNumber === "ALT-150-12"));
});

test("PM request for a fleet scales kit quantity to fleet size", () => {
  const r = demoTriage(byId("pm-schedule-request").text);
  assert.ok(r.probableParts.length > 0);
  assert.equal(r.probableParts[0].quantity, 6);
});

test("demo triage is deterministic", () => {
  for (const s of SAMPLE_TICKETS) assert.deepEqual(demoTriage(s.text), demoTriage(s.text));
});

test("matchSample recognizes pasted samples only", () => {
  assert.equal(matchSample("  " + byId("warranty-claim-inquiry").text + "\n"), "warranty-claim-inquiry");
  assert.equal(matchSample("random text"), undefined);
});

test("custom ticket: safety language escalates to P1", () => {
  const r = demoTriage("Our wheel loader has a fuel leak near the exhaust and smoke, unsafe to run. Need help.");
  assert.equal(r.priority, "P1");
});

test("redactPii masks emails and phone numbers", () => {
  const out = redactPii("Reach me at j.doe@example.com or (555) 010-2233 tomorrow.");
  assert.equal(out, "Reach me at [EMAIL_1] or [PHONE_1] tomorrow.");
});

test("normalizeResult validates enums and coerces fields", () => {
  const ok = normalizeResult({
    priority: "p2",
    category: "warranty",
    equipment: { type: "Dozer", hours: "1,200" },
    probableParts: [{ partNumber: "X-1", description: "Thing" }],
    missingInfo: ["Serial number"],
    confidence: 82,
  });
  assert.equal(ok.priority, "P2");
  assert.equal(ok.category, "Warranty");
  assert.equal(ok.equipment.hours, 1200);
  assert.equal(ok.equipment.model, null);
  assert.equal(ok.probableParts[0].quantity, 1);
  assert.equal(ok.confidence, 0.82);
  assert.throws(() => normalizeResult({ priority: "P9", category: "Warranty" }), TriageError);
  assert.throws(() => normalizeResult({ priority: "P1", category: "Other" }), TriageError);
});

test("extractJson handles code fences", () => {
  assert.deepEqual(extractJson('\`\`\`json\n{"a":1}\n\`\`\`'), { a: 1 });
});

test("provider requests use structured outputs and redact PII", () => {
  const oa = buildProviderRequest("Call 555-010-2233", { provider: "openai", apiKey: "k" });
  const oaBody = JSON.parse(String(oa.init.body));
  assert.equal(oaBody.response_format.type, "json_schema");
  assert.match(oaBody.messages[1].content, /\[PHONE_1\]/);
  assert.equal((oa.init.headers as Record<string, string>).authorization, "Bearer k");

  const an = buildProviderRequest("hi", { provider: "anthropic", apiKey: "k" });
  const anBody = JSON.parse(String(an.init.body));
  assert.equal(anBody.tool_choice.name, "record_triage");
  assert.equal((an.init.headers as Record<string, string>)["x-api-key"], "k");
});

const modelOut = {
  priority: "P1",
  priorityReason: "Down",
  category: "Emergency Breakdown",
  equipment: { type: "Skid Steer Loader", model: null, unitId: null, hours: null },
  faultSummary: "Leak",
  probableParts: [],
  recommendedNextAction: "Dispatch",
  customerDraftReply: "Hello",
  missingInfo: [],
  confidence: 0.9,
};

test("liveTriage parses OpenAI and Anthropic responses via injected fetch", async () => {
  const oaFetch = (async () =>
    new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(modelOut) } }] }), { status: 200 })) as typeof fetch;
  const r1 = await liveTriage("x", { provider: "openai", apiKey: "k", fetchImpl: oaFetch });
  assert.equal(r1.priority, "P1");

  const anFetch = (async () =>
    new Response(JSON.stringify({ content: [{ type: "tool_use", name: "record_triage", input: modelOut }] }), { status: 200 })) as typeof fetch;
  const r2 = await liveTriage("x", { provider: "anthropic", apiKey: "k", fetchImpl: anFetch });
  assert.equal(r2.category, "Emergency Breakdown");

  const bad = (async () => new Response("nope", { status: 401 })) as typeof fetch;
  await assert.rejects(liveTriage("x", { provider: "openai", apiKey: "bad", fetchImpl: bad }), (e: unknown) => e instanceof TriageError && e.status === 401);
});

// ---- HTTP handler ----

const post = (body: unknown) =>
  new Request("https://example.test/api/triage", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "https://triage.jmottram-ai.com" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

test("GET / serves the UI", async () => {
  const res = await handleRequest(new Request("https://example.test/"));
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type") ?? "", /text\/html/);
  const html = await res.text();
  assert.match(html, /Service Coordinator/);
  assert.match(html, /<\/script>/);
});

test("GET /api/samples and /api/health", async () => {
  const s = await handleRequest(new Request("https://example.test/api/samples"));
  assert.equal(((await s.json()) as any).samples.length, 5);
  const h = await handleRequest(new Request("https://example.test/api/health"));
  assert.equal(((await h.json()) as any).defaultMode, "demo");
});

test("POST /api/triage defaults to Demo Mode", async () => {
  const res = await handleRequest(post({ text: byId("skid-steer-hydraulic-leak").text }));
  assert.equal(res.status, 200);
  const d = (await res.json()) as any;
  assert.equal(d.meta.mode, "demo");
  assert.equal(d.meta.matchedSampleId, "skid-steer-hydraulic-leak");
  assert.equal(d.result.priority, "P1");
  assert.ok(d.priorityLabel);
});

test("POST /api/triage validates input", async () => {
  assert.equal((await handleRequest(post("not json"))).status, 400);
  assert.equal((await handleRequest(post({ text: "   " }))).status, 400);
  assert.equal((await handleRequest(post({ text: "a".repeat(8001) }))).status, 413);
  assert.equal((await handleRequest(post({ text: "hi", mode: "turbo" }))).status, 400);
  assert.equal((await handleRequest(new Request("https://example.test/api/triage"))).status, 405);
  assert.equal((await handleRequest(new Request("https://example.test/nope"))).status, 404);
});

test("BYOK live mode requires provider and key, and never echoes the key", async () => {
  assert.equal((await handleRequest(post({ text: "hi", mode: "live" }))).status, 400);
  assert.equal((await handleRequest(post({ text: "hi", mode: "live", provider: "openai" }))).status, 401);

  let seenAuth = "";
  const mock = (async (_url: unknown, init: RequestInit) => {
    seenAuth = (init.headers as Record<string, string>).authorization;
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(modelOut) } }] }), { status: 200 });
  }) as typeof fetch;
  const res = await handleRequest(post({ text: "skid steer down", mode: "live", provider: "openai", apiKey: "sk-test-SECRET" }), mock);
  assert.equal(res.status, 200);
  const txt = await res.text();
  assert.equal(seenAuth, "Bearer sk-test-SECRET");
  assert.doesNotMatch(txt, /SECRET/);
  const d = JSON.parse(txt);
  assert.equal(d.meta.mode, "live");
  assert.equal(d.meta.provider, "openai");
});

test("HTTP requests redirect to HTTPS with 301 except localhost", async () => {
  const res = await handleRequest(new Request("http://triage.jmottram-ai.com/"));
  assert.equal(res.status, 301);
  assert.equal(res.headers.get("location"), "https://triage.jmottram-ai.com/");
  const local = await handleRequest(new Request("http://localhost:8787/api/health"));
  assert.equal(local.status, 200);
});

test("GET /sitemap.xml, /robots.txt, and / include SEO metadata and HSTS", async () => {
  const sm = await handleRequest(new Request("https://triage.jmottram-ai.com/sitemap.xml"));
  assert.equal(sm.status, 200);
  assert.match(sm.headers.get("content-type") ?? "", /application\/xml/);
  assert.match(sm.headers.get("strict-transport-security") ?? "", /max-age=31536000/);
  assert.match(await sm.text(), /https:\/\/triage\.jmottram-ai\.com\//);

  const rb = await handleRequest(new Request("https://triage.jmottram-ai.com/robots.txt"));
  assert.equal(rb.status, 200);
  assert.match(rb.headers.get("content-type") ?? "", /text\/plain/);
  assert.match(await rb.text(), /Sitemap: https:\/\/triage\.jmottram-ai\.com\/sitemap\.xml/);

  const home = await handleRequest(new Request("https://triage.jmottram-ai.com/"));
  assert.equal(home.status, 200);
  assert.match(home.headers.get("strict-transport-security") ?? "", /max-age=31536000/);
  const html = await home.text();
  assert.ok(html.includes("<title>Service Coordinator | Jason Mottram</title>"));
  assert.ok(html.includes('rel="canonical" href="https://triage.jmottram-ai.com/"'));
  assert.ok(html.includes('application/ld+json'));
});
