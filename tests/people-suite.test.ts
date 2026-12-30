import { test } from "node:test";
import assert from "node:assert/strict";
import { PEOPLE_LIVE, SUITE_BAR_JS, parseFrom, suiteBarHtml } from "../src/suite-bar.ts";

test("People stays hidden while the launch flag is disabled", () => {
  assert.equal(suiteBarHtml("triage", false).includes("people.jmottram-ai.com"), false);
  assert.equal(parseFrom("people", "triage", false), null);
  assert.equal(suiteBarHtml("triage").includes("people.jmottram-ai.com"), PEOPLE_LIVE);
  assert.equal(SUITE_BAR_JS.includes("people.jmottram-ai.com"), PEOPLE_LIVE);
});

test("enabling People adds its link after Inventory and supports the return banner", () => {
  const html = suiteBarHtml("triage", true);
  assert.ok(html.includes('href="https://people.jmottram-ai.com/?from=triage">People<'));
  assert.ok(html.indexOf(">People<") > html.indexOf(">Inventory<"));
  assert.equal(parseFrom("people", "triage", true)?.label, "People");
});
