// Request body size limit for POST /api/triage (security audit follow-up).
import test from "node:test";
import assert from "node:assert/strict";
import { handleTriage, MAX_BODY_BYTES } from "../src/index.ts";

const req = (body: string) =>
  new Request("https://triage.jmottram-ai.com/api/triage", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "https://triage.jmottram-ai.com" },
    body,
  });

test("a normal ticket still triages in Demo Mode", async () => {
  const res = await handleTriage(req(JSON.stringify({ text: "Excavator is down, hydraulic leak at the boom cylinder." })));
  assert.equal(res.status, 200);
});

test("a ticket at the 8,000-character limit still fits under the body cap", async () => {
  const res = await handleTriage(req(JSON.stringify({ text: "hydraulic leak ".repeat(530).slice(0, 8000) })));
  assert.equal(res.status, 200);
});

test("an oversized body is rejected with 413 before parsing", async () => {
  const big = JSON.stringify({ text: "a".repeat(MAX_BODY_BYTES + 10) });
  const res = await handleTriage(req(big));
  assert.equal(res.status, 413);
  const data = (await res.json()) as { error: { code: string } };
  assert.equal(data.error.code, "body_too_large");
});

test("multi-byte characters count as bytes toward the cap", async () => {
  const big = JSON.stringify({ text: "\u00e9".repeat(MAX_BODY_BYTES / 2 + 100) });
  const res = await handleTriage(req(big));
  assert.equal(res.status, 413);
});

test("malformed JSON still returns the existing 400", async () => {
  const res = await handleTriage(req("{not json"));
  assert.equal(res.status, 400);
});
