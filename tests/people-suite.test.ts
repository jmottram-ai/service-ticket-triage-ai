import { test } from "node:test";
import assert from "node:assert/strict";
import { PEOPLE_LIVE, SUITE_BAR_JS, handoffHtml, parseFrom, suiteBarHtml } from "../src/suite-bar.ts";

test("People stays hidden while the launch flag is disabled", () => {
  assert.equal(suiteBarHtml("triage", false).includes("people.jmottram-ai.com"), false);
  assert.equal(parseFrom("people", "triage", false), null);
  assert.equal(suiteBarHtml("triage").includes("people.jmottram-ai.com"), PEOPLE_LIVE);
  assert.equal(SUITE_BAR_JS.includes("people.jmottram-ai.com"), PEOPLE_LIVE);
});

test("enabling People adds its link after Inventory and supports the return banner", () => {
  const html = suiteBarHtml("triage", true);
  assert.ok(html.includes('href="https://people.jmottram-ai.com/?from=triage" title="Employee Engagement" aria-label="Employee Engagement">Engagement<'));
  assert.ok(html.indexOf(">Engagement<") > html.indexOf(">Inventory</"));
  assert.equal(parseFrom("people", "triage", true)?.label, "Engagement");
  const banner = handoffHtml(parseFrom("people", "triage", true)!);
  assert.ok(banner.includes("You came here from <strong>Employee Engagement</strong>"));
  assert.ok(banner.includes('href="https://people.jmottram-ai.com/">← Back to Employee Engagement'));
  assert.ok(SUITE_BAR_JS.includes("'people': ['Employee Engagement', 'https://people.jmottram-ai.com/']"));
});
