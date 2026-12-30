import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { APP_ALTERNATE_NAME, APP_NAME, APP_SEARCH_DESCRIPTION, HOME_SCREEN_NAME } from "../src/brand.ts";
import { SUITE_APPS } from "../src/suite-bar.ts";
import { WHATS_NEW } from "../src/whats-new.ts";
import { handleRequest } from "../src/index.ts";
import { getHtml, hasBrowser, openPage, pageErrors, useBrowser } from "./helpers/browser.ts";

useBrowser();

const NOTE = "Repair order stages follow the work order status dropdown and customer approval, and every category in the single-line open ticket bar filters the list.";
const PROD = "https://triage.jmottram-ai.com";

test("the product name is Service Coordinator in the header, titles, sharing tags and structured data", async () => {
  const html = await getHtml();
  assert.equal(APP_NAME, "Service Coordinator");
  assert.ok(html.includes("<h1>Service Coordinator</h1>"));
  assert.ok(html.includes("<title>Service Coordinator | Jason Mottram</title>"));
  assert.ok(html.includes('property="og:title" content="Service Coordinator | Jason Mottram"'));
  assert.ok(html.includes('name="twitter:title" content="Service Coordinator | Jason Mottram"'));
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1]);
  assert.equal(ld.name, "Service Coordinator");
  assert.equal(ld.alternateName, APP_ALTERNATE_NAME);
  assert.equal(APP_ALTERNATE_NAME, "Service Ticket Triage");
  assert.match(APP_SEARCH_DESCRIPTION, /service ticket triage/);
  assert.ok(html.includes('name="description" content="' + APP_SEARCH_DESCRIPTION + '"'));
  assert.ok(html.includes('property="og:description" content="' + APP_SEARCH_DESCRIPTION + '"'));
  assert.ok(html.includes('name="twitter:description" content="' + APP_SEARCH_DESCRIPTION + '"'));
  assert.match(ld.description, /service ticket triage/);
});

test("the suite bar, home screen label and Updated note use the new name", async () => {
  assert.equal(SUITE_APPS.find((a) => a.id === "triage")?.label, "Service Coordinator");
  assert.equal(HOME_SCREEN_NAME, "Service Coord.");
  assert.equal(WHATS_NEW.date, "Dec 30");
  assert.equal(WHATS_NEW.notes[0], NOTE);
  const html = await getHtml();
  assert.match(html, /aria-current="page">Service Coordinator</);
  assert.ok(html.includes('<meta name="apple-mobile-web-app-title" content="Service Coord." />'));
  const manifest = await (await handleRequest(new Request(PROD + "/manifest.webmanifest"))).json() as { name: string; short_name: string };
  assert.deepEqual([manifest.name, manifest.short_name], ["Service Coordinator", "Service Coord."]);
  assert.ok(html.includes("<li>" + NOTE + "</li>"));
  assert.match(html, /Updated Dec 30/);
});

test("the triage step keeps its name, and saved queues and handoff ids stay the same", async () => {
  const html = await getHtml();
  assert.match(html, />Triage ticket</);
  assert.match(html, /<option value="Triaged">Triaged<\/option>/);
  assert.ok(html.includes("triage-queue-v1"));
  assert.ok(html.includes('href="https://map.jmottram-ai.com/?from=triage">Field Sales'));
  assert.ok(html.includes('href="https://inventory.jmottram-ai.com/?from=triage" title="Parts Inventory &amp; Controls" aria-label="Parts Inventory &amp; Controls">Inventory'));
  assert.ok(html.includes('href="https://triage.jmottram-ai.com/"'));
  assert.ok(html.includes('href="https://jmottram-ai.com/tools/service-ticket-triage/"'));
});

test("the old product name appears only in the note, alternateName, search copy, and paths", async () => {
  const html = await getHtml();
  const allowed = [
    NOTE,
    '"alternateName": "Service Ticket Triage"',
    APP_SEARCH_DESCRIPTION,
    JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1]).description as string,
    "https://triage.jmottram-ai.com/",
    "https://jmottram-ai.com/tools/service-ticket-triage/",
    "https://github.com/jmottram-ai/service-ticket-triage-ai",
    "from=triage",
    "/api/triage",
    "triage-queue-v1",
    "Triage ticket",
    "Triaged",
    "triaged",
    "triaging",
    "Submitted in triage",
  ];
  let rest = html;
  for (const a of allowed) rest = rest.split(a).join("");
  assert.doesNotMatch(rest, /Service Ticket(?: &amp; Quote)? Triage(?: AI)?/);
  assert.doesNotMatch(rest, /Service Ticket & Quote Triage AI/);
  assert.doesNotMatch(html, /aria-current="page">Triage</);
  assert.doesNotMatch(html, /apple-mobile-web-app-title" content="Triage"/);

  const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
  assert.match(readme, /^# Service Coordinator$/m);
  assert.match(readme, /service ticket triage/);
  let readmeRest = readme
    .split("https://triage.jmottram-ai.com").join("")
    .split("https://jmottram-ai.com/tools/service-ticket-triage/").join("")
    .split("service-ticket-triage").join("")
    .split("from=triage").join("")
    .split("/api/triage").join("")
    .split("src/triage.ts").join("")
    .split("tests/triage.test.ts").join("")
    .split("service ticket triage").join("")
    .split("Triage ticket").join("")
    .split("triaged").join("")
    .split("triaging").join("")
    .split("triage").join("");
  assert.doesNotMatch(readmeRest, /Service Ticket/);
  assert.doesNotMatch(readme, /Field Sales, Triage and Inventory/);
});

test("the live address still returns 200, and ?account= and ?from= still work", async () => {
  for (const path of ["/", "/?account=heartland-earthworks", "/?from=field-sales", "/?from=inventory", "/?from=map", "/?account=lone-star-pipeline&from=field-sales"]) {
    const res = await handleRequest(new Request(PROD + path));
    assert.equal(res.status, 200, path);
  }
  const account = await getHtml("/?account=heartland-earthworks");
  assert.match(account, /Heartland Earthworks/);
  assert.match(account, /id="accountBanner"/);
  const from = await getHtml("/?from=inventory");
  assert.match(from, /You came here from <strong>Parts Inventory & Controls<\/strong>/);
  assert.match(from, /← Back to Parts Inventory & Controls/);
});

test("browser: the suite bar fits at 320px and 360px without sideways overflow", async (t) => {
  if (!hasBrowser()) return t.skip("Chrome not available");
  for (const [w, minPx] of [[320, 11], [360, 12], [390, 12]] as const) {
    const page = await openPage("/", w, 800);
    try {
      const r = await page.eval(`(() => {
        const items = [...document.querySelectorAll('.suite-item')];
        const sizes = items.map((el) => parseFloat(getComputedStyle(el).fontSize));
        const overflow = items.some((el) => el.scrollWidth > el.clientWidth + 1);
        return {
          sw: document.documentElement.scrollWidth,
          vw: innerWidth,
          min: Math.min(...sizes),
          overflow,
          labels: items.map((el) => el.textContent),
        };
      })()`);
      assert.equal(r.vw, w);
      assert.ok(r.sw <= r.vw, JSON.stringify(r));
      assert.equal(r.overflow, false, JSON.stringify(r));
      assert.ok(r.min >= minPx, JSON.stringify(r));
      assert.deepEqual(r.labels, ["Field Sales", "Service Coordinator", "Inventory", "Engagement", "Marketing"]);
    } finally { await page.close(); }
  }
  assert.deepEqual(pageErrors(), []);
});
