import { test } from "node:test";
import assert from "node:assert/strict";

import {
  generateAccountTickets,
  hashAccountId,
  humanizeAccountSlug,
  jsonForHtmlScript,
  parseAccountQuery,
  parseOpenTickets,
  sanitizeAccountId,
  sanitizeAccountName,
} from "../src/account-context.ts";
import { handleRequest } from "../src/index.ts";
import { renderUiHtml, UI_HTML } from "../src/ui.ts";
import { demoTriage } from "../src/triage.ts";

const HEARTLAND_QUERY =
  "account=heartland-earthworks&accountName=Heartland%20Earthworks&openTickets=9";

test("humanizeAccountSlug turns kebab-case ids into display names", () => {
  assert.equal(humanizeAccountSlug("heartland-earthworks"), "Heartland Earthworks");
  assert.equal(humanizeAccountSlug("north_star_excavating"), "North Star Excavating");
});

test("parseAccountQuery reads account, accountName, and openTickets", () => {
  const parsed = parseAccountQuery(new URLSearchParams(HEARTLAND_QUERY));
  assert.ok(parsed);
  assert.equal(parsed!.accountId, "heartland-earthworks");
  assert.equal(parsed!.accountName, "Heartland Earthworks");
  assert.equal(parsed!.openTickets, 9);
  assert.equal(parsed!.openTicketsProvided, true);
  assert.equal(parsed!.tickets.length, 9);
});

test("parseAccountQuery humanizes the slug when accountName is omitted", () => {
  const parsed = parseAccountQuery(new URLSearchParams("account=heartland-earthworks"));
  assert.ok(parsed);
  assert.equal(parsed!.accountName, "Heartland Earthworks");
  // Known map accounts use the shared repository count even when openTickets is omitted.
  assert.equal(parsed!.openTicketsProvided, true);
  assert.equal(parsed!.tickets.length, 9);
  assert.equal(parsed!.openTickets, parsed!.tickets.length);
});

test("missing or invalid account leaves the default view unfiltered", () => {
  assert.equal(parseAccountQuery(new URLSearchParams("")), null);
  assert.equal(parseAccountQuery(new URLSearchParams("accountName=Heartland")), null);
  assert.equal(parseAccountQuery(new URLSearchParams("account=")), null);
  assert.equal(parseAccountQuery(new URLSearchParams("account=%3Cscript%3Ealert(1)%3C%2Fscript%3E")), null);
});

test("query sanitizers strip XSS payloads from account fields", () => {
  assert.equal(sanitizeAccountId("Heartland-Earthworks"), "heartland-earthworks");
  assert.equal(sanitizeAccountId("<img src=x onerror=alert(1)>"), null);
  assert.equal(sanitizeAccountName('Heartland <script>alert(1)</script> Earthworks'), "Heartland Earthworks");
  assert.equal(sanitizeAccountName('<img src=x onerror=alert(1)>'), null);
  assert.equal(sanitizeAccountName('"><svg/onload=alert(1)>'), null);
  assert.equal(parseOpenTickets("9"), 9);
  assert.equal(parseOpenTickets("9<script>"), null);
  assert.equal(parseOpenTickets("-3"), null);
  assert.equal(parseOpenTickets("100"), null);
});

test("account ticket generation is deterministic and account-specific", () => {
  const a = generateAccountTickets("heartland-earthworks", "Heartland Earthworks", 9);
  const b = generateAccountTickets("heartland-earthworks", "Heartland Earthworks", 9);
  const other = generateAccountTickets("north-star-excavating", "North Star Excavating", 7);
  assert.deepEqual(a, b);
  assert.equal(a.length, 9);
  assert.match(a[0]!.text, /\bDOWN\b/);
  assert.equal(demoTriage(a[0]!.text).priority, "P1");
  assert.notDeepEqual(
    a.map((t) => t.id),
    other.map((t) => t.id),
  );
  assert.equal(hashAccountId("heartland-earthworks"), hashAccountId("heartland-earthworks"));
  for (const ticket of a) {
    assert.match(ticket.text, /Heartland Earthworks/);
    assert.match(ticket.text, new RegExp(ticket.unitId.replace("-", "\\-")));
    assert.ok(ticket.title.includes(ticket.unitId));
    assert.ok(ticket.text.length > 80);
    const triage = demoTriage(ticket.text);
    assert.ok(["P1", "P2", "P3", "P4"].includes(triage.priority));
    assert.ok(triage.equipment.unitId);
  }
});

test("generated tickets stay synthetic and avoid firewall terms", () => {
  const tickets = generateAccountTickets("sunshine-state-grading", "Sunshine State Grading", 3);
  const blob = JSON.stringify(tickets);
  assert.doesNotMatch(blob, /Brooks|Jacksonville|HVAC|MEP|building[- ]solutions/i);
  assert.equal(tickets.length, 3);
});

test("jsonForHtmlScript escapes characters that could break out of a script tag", () => {
  const encoded = jsonForHtmlScript({ accountName: "</script><script>alert(1)</script>" });
  assert.doesNotMatch(encoded, /<\/script>/i);
  assert.match(encoded, /\\u003c/);
  assert.deepEqual(JSON.parse(encoded), { accountName: "</script><script>alert(1)</script>" });
});

test("GET / without account keeps the default sample workspace", async () => {
  const res = await handleRequest(new Request("https://example.test/"));
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.equal(html, UI_HTML);
  assert.match(html, /id="accountBanner"[^>]*hidden/);
  assert.match(html, /id="account-deep-link">null</);
  assert.match(html, /Try a synthetic sample/);
  assert.match(html, /fetch\('\/api\/samples'\)/);
  assert.match(html, /<a class="home-link site-emblem-link" href="https:\/\/jmottram-ai.com" title=/);
  assert.match(html, /cloudflareinsights\.com\/beacon\.min\.js/);
  assert.match(res.headers.get("content-security-policy") ?? "", /default-src 'none'/);
});

test("GET /?account= injects a sanitized account payload and banner markup", async () => {
  const res = await handleRequest(new Request("https://example.test/?" + HEARTLAND_QUERY));
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /Account context/);
  assert.match(html, /← Back to Field Sales/);
  assert.match(html, /Clear customer/);
  assert.doesNotMatch(html, /Clear account filter/);
  assert.match(html, /https:\/\/map\.jmottram-ai\.com/);
  const payloadMatch = html.match(/<script type="application\/json" id="account-deep-link">([\s\S]*?)<\/script>/);
  assert.ok(payloadMatch);
  const payload = JSON.parse(payloadMatch![1]!);
  assert.equal(payload.accountId, "heartland-earthworks");
  assert.equal(payload.accountName, "Heartland Earthworks");
  assert.equal(payload.openTickets, 9);
  assert.equal(payload.tickets.length, 9);
  assert.match(payload.tickets[0].text, /Heartland Earthworks/);
  assert.match(html, /accountBannerName'\)\.textContent/);
  assert.match(html, /b\.textContent = s\.title/);
});

test("GET / with XSS query values never reflects raw markup", async () => {
  const url =
    "https://example.test/?account=heartland-earthworks&accountName=" +
    encodeURIComponent('<img src=x onerror=alert(1)>Heartland Earthworks') +
    "&openTickets=" +
    encodeURIComponent("9<script>alert(1)</script>");
  const res = await handleRequest(new Request(url));
  const html = await res.text();
  assert.doesNotMatch(html, /<img src=x/i);
  assert.doesNotMatch(html, /onerror=alert/i);
  assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/i);
  const payloadMatch = html.match(/<script type="application\/json" id="account-deep-link">([\s\S]*?)<\/script>/);
  assert.ok(payloadMatch);
  const payload = JSON.parse(payloadMatch![1]!);
  assert.equal(payload.accountName, "Heartland Earthworks");
  // The invalid openTickets value is ignored; the known account's repository count is used.
  assert.equal(payload.openTicketsProvided, true);
  assert.equal(payload.openTickets, 9);
  assert.doesNotMatch(JSON.stringify(payload), /<script|onerror|alert\(1\)/i);
});

test("renderUiHtml is identical to the default UI when account is absent", () => {
  assert.equal(renderUiHtml(new URLSearchParams("")), UI_HTML);
  assert.equal(renderUiHtml(new URLSearchParams("foo=bar")), UI_HTML);
});
