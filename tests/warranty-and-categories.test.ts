import { test } from "node:test";
import assert from "node:assert/strict";
import { demoTriage, SAMPLE_TICKETS } from "../src/triage.ts";
import { buildSeedQueue, MAP_ACCOUNTS } from "../src/queue.ts";
import { repairHistoryFor } from "../src/ro-history.ts";
import { hasBrowser, openPage, pageErrors, useBrowser, waitFor } from "./helpers/browser.ts";

useBrowser();

test("no sample, seeded ticket, work order or past repair pairs Emergency Breakdown with a not-down priority", () => {
  const seed = buildSeedQueue();
  const tickets = [
    ...SAMPLE_TICKETS.map(x => ({ id: x.id, text: x.text })),
    ...seed.map(x => ({ id: x.id, text: x.text })),
  ];
  const check = (id: string, r: { priority?: string; category?: string }) => {
    if (r.category === "Emergency Breakdown") assert.equal(r.priority, "P1", id);
  };
  for (const t of tickets) {
    const r = demoTriage(t.text);
    check(t.id, r);
    assert.deepEqual(demoTriage(t.text), r, t.id + " is deterministic");
  }
  for (const it of seed) {
    if (it.workOrder) check(it.id + " work order", it.workOrder);
    if (it.triage) check(it.id + " saved triage", it.triage as any);
  }
  for (const a of MAP_ACCOUNTS) for (const h of repairHistoryFor(a.id)) check(h.roNumber, h);

  const dozers = seed.filter(x => /dozer/i.test(x.text) && /overheating/i.test(x.text));
  assert.ok(dozers.length > 0);
  for (const d of dozers) {
    const r = demoTriage(d.text);
    assert.equal(r.priority, "P2");
    assert.equal(r.category, "Repair");
  }
  for (const text of [
    "Dozer is leaking oil but it is not down. Need a technician to repair it.",
    "Excavator is still running and overheating; let it cool down before the technician looks at it.",
    "Forklift may go down soon, it is making a grinding noise. Please repair.",
  ]) {
    const r = demoTriage(text);
    assert.notEqual(r.category, "Emergency Breakdown", text);
  }
  const down = demoTriage("Our excavator is down at the yard with a hydraulic leak. Send a technician today.");
  assert.equal(down.priority, "P1");
  assert.equal(down.category, "Emergency Breakdown");
  const smoke = demoTriage("Dozer is still running but there is smoke. Please send a technician.");
  assert.equal(smoke.priority, "P1");
  assert.notEqual(smoke.category, "Emergency Breakdown");
});

for (const width of [320, 390, 1440]) {
  test("browser: warranty labels sit beside their checkboxes on tickets and work orders at " + width + "px", async (t) => {
    if (!hasBrowser()) return t.skip("Chrome not available");
    const page = await openPage("/", width, 900);
    try {
      for (const [status, id] of [["New", "ticketWarranty"], ["Converted to WO", "woWarranty"]]) {
        await page.eval("document.querySelector('#queueList .queue-row[data-status=" + JSON.stringify(status) + "] .queue-open').click()");
        await waitFor(() => page.eval<boolean>("document.getElementById(" + JSON.stringify(id) + ").getClientRects().length > 0"));
        const m = await page.eval<any>("(() => { const i = document.getElementById(" + JSON.stringify(id) + "); const l = i.closest('label'); const a = i.getBoundingClientRect(), b = l.getBoundingClientRect(); const range = document.createRange(); range.selectNodeContents(l.lastChild); const c = range.getBoundingClientRect(); return { inputRight: a.right, inputCenter: a.top + a.height / 2, textLeft: c.left, textCenter: c.top + c.height / 2, height: b.height, width: b.width }; })()");
        assert.ok(m.textLeft >= m.inputRight, id + ": " + JSON.stringify(m));
        assert.ok(Math.abs(m.textCenter - m.inputCenter) <= 3, id + ": " + JSON.stringify(m));
        if (width <= 760) assert.ok(m.height >= 44 && m.width >= 44, id + ": " + JSON.stringify(m));
      }
      assert.deepEqual(pageErrors(), []);
    } finally { await page.close(); }
  });
}
