import { test } from "node:test";
import assert from "node:assert/strict";
import { SUITE_BAR_JS, parseFrom, suiteBarHtml, suiteTopHtml } from "../src/suite-bar.ts";

test("suite bar ends with People and Marketing and links back to Marketing", () => {
  const html = suiteBarHtml("triage");
  const labels = html.split("<li>").slice(1).map((s) => s.split(">")[1].split("<")[0]);
  assert.deepEqual(labels, ["Field Sales", "Service Coordinator", "Inventory", "Engagement", "Marketing"]);
  assert.ok(html.includes('href="https://marketing.jmottram-ai.com/?from=triage">Marketing<'));
  assert.ok(SUITE_BAR_JS.includes("'marketing': ['Marketing', 'https://marketing.jmottram-ai.com/']"));
  const from = parseFrom("marketing", "triage");
  assert.equal(from?.label, "Marketing");
  const banner = suiteTopHtml("triage", from);
  assert.ok(banner.includes("You came here from <strong>Marketing</strong>"));
  assert.ok(banner.includes('href="https://marketing.jmottram-ai.com/">← Back to Marketing'));
});
