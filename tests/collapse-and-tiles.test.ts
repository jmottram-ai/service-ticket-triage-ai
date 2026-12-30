import { test } from "node:test";
import assert from "node:assert/strict";
import { hasBrowser, openPage, pageErrors, useBrowser } from "./helpers/browser.ts";
import { applyAdvance } from "../src/wo-lifecycle.ts";

useBrowser();

const sleep = (ms: number) => "new Promise((r) => setTimeout(r, " + ms + "))";

test("advancing from Scheduled reaches Invoiced and keeps the work order open", () => {
  assert.deepEqual(applyAdvance(3, "Tech Assigned"), { stageIndex: 4, woStatus: "Complete, waiting to close" });
  assert.deepEqual(applyAdvance(3, "Tech Working on It"), { stageIndex: 4, woStatus: "Complete, waiting to close" });
});

for (const width of [320, 390, 768, 1440]) {
  test("browser: choosing a New ticket collapses the queue into a slim bar at " + width + "px", async (t) => {
    if (!hasBrowser()) return t.skip("Chrome not available");
    const page = await openPage("/", width, 800);
    try {
      const before = await page.eval<number>("document.querySelectorAll('#queueList .queue-row').length");
      await page.eval("document.querySelector('#queueList .queue-row[data-status=\"New\"] .queue-open').click()");
      await page.eval(sleep(300));
      const s = await page.eval<any>("(() => { const bar = document.getElementById('queueSlim'); const btn = document.getElementById('queueSlimToggle'); const r = btn.getBoundingClientRect(); return { barHidden: bar.hidden, expanded: btn.getAttribute('aria-expanded'), h: r.height, w: r.width, panelHidden: getComputedStyle(document.getElementById('queuePanel')).display === 'none', text: document.getElementById('queueSlimItem').textContent, focus: document.activeElement.id, mainTop: document.querySelector('main').getBoundingClientRect().top, barBottom: bar.getBoundingClientRect().bottom, overflow: document.documentElement.scrollWidth > innerWidth, created: document.getElementById('repairOrder').getAttribute('data-ro-created') }; })()");
      assert.equal(s.barHidden, false);
      assert.equal(s.expanded, "false");
      assert.ok(s.h >= 44 && s.w >= 44, JSON.stringify(s));
      assert.equal(s.panelHidden, true);
      assert.match(s.text, /New ticket/);
      assert.equal(await page.eval<string>("document.getElementById('queueSlimToggle').getAttribute('aria-label')"), "Show customer list");
      assert.equal(await page.eval<string>("document.getElementById('queueSlimToggle').textContent.trim()"), "");
      assert.equal(s.focus, "workspaceHeading");
      assert.ok(s.mainTop >= s.barBottom - 1, "workspace starts below the slim bar: " + JSON.stringify(s));
      assert.ok(s.mainTop < 400, "workspace is near the top: " + JSON.stringify(s));
      assert.equal(s.overflow, false);
      assert.equal(s.created, "false", "selecting a ticket never creates a work order");
      await page.eval("document.getElementById('queueSlimToggle').click()");
      await page.eval(sleep(200));
      const back = await page.eval<any>("({ barHidden: document.getElementById('queueSlim').hidden, panelShown: getComputedStyle(document.getElementById('queuePanel')).display !== 'none', rows: document.querySelectorAll('#queueList .queue-row').length, expanded: document.getElementById('queueSlimToggle').getAttribute('aria-expanded') })");
      // The slim bar stays, with the caret now pointing down, so the list can be folded again.
      assert.equal(back.barHidden, false);
      assert.equal(await page.eval<string>("document.getElementById('queueSlimToggle').getAttribute('aria-label')"), "Hide customer list");
      await page.eval("document.getElementById('queueSlimToggle').click()");
      await page.eval(sleep(200));
      const again = await page.eval<any>("({ collapsed: document.getElementById('queuePanel').classList.contains('queue-collapsed-hide'), expanded: document.getElementById('queueSlimToggle').getAttribute('aria-expanded'), label: document.getElementById('queueSlimToggle').getAttribute('aria-label'), w: document.getElementById('queueSlimToggle').getBoundingClientRect().width, h: document.getElementById('queueSlimToggle').getBoundingClientRect().height, left: document.getElementById('queueSlimToggle').getBoundingClientRect().left < document.getElementById('queueSlimItem').getBoundingClientRect().left, text: document.getElementById('queueSlimItem').textContent })");
      assert.equal(again.collapsed, true);
      assert.equal(again.expanded, "false");
      assert.equal(again.label, "Show customer list");
      assert.ok(again.w >= 44 && again.h >= 44, JSON.stringify(again));
      assert.equal(again.left, true);
      assert.match(again.text, /New ticket/);
      await page.eval("document.getElementById('queueSlimToggle').click()");
      await page.eval(sleep(200));
      assert.equal(back.panelShown, true);
      assert.equal(back.rows, before);
      assert.equal(back.expanded, "true");
      // A non-New item keeps today's behavior: the list stays open.
      await page.eval("document.querySelector('#queueList .queue-row[data-status=\"Converted to WO\"] .queue-open').click()");
      await page.eval(sleep(200));
      assert.equal(await page.eval<boolean>("document.getElementById('queueSlim').hidden"), true);
      assert.equal(await page.eval<boolean>("getComputedStyle(document.getElementById('queuePanel')).display !== 'none'"), true);
      assert.deepEqual(pageErrors(), []);
    } finally { await page.close(); }
  });
}

test("browser: New Tickets and Complete, waiting to close tiles filter and follow the sync logic", async (t) => {
  if (!hasBrowser()) return t.skip("Chrome not available");
  const page = await openPage("/", 1280, 900);
  try {
    const counts = "({ nw: +document.getElementById('kpiNewTickets').textContent, done: +document.getElementById('kpiCompleteOpen').textContent, rows: document.querySelectorAll('#queueList .queue-row').length, filter: document.getElementById('queueStatusFilter').value })";
    const start = await page.eval<any>(counts);
    const newRows = await page.eval<number>("document.querySelectorAll('#queueList .queue-row[data-status=\"New\"]').length");
    assert.equal(start.nw, newRows);
    assert.equal(start.done, 0);
    await page.eval("document.querySelector('.kpi-btn[data-filter=\"newtickets\"]').click()");
    await page.eval(sleep(200));
    let c = await page.eval<any>(counts);
    assert.equal(c.filter, "newtickets");
    assert.equal(c.rows, c.nw);
    assert.equal(await page.eval<number>("document.querySelectorAll('#queueList .queue-row[data-status=\"New\"]').length"), c.rows);
    assert.equal(await page.eval<string>("document.querySelector('.kpi-btn[data-filter=\"newtickets\"]').getAttribute('aria-pressed')"), "true");
    // Triage a New ticket: New Tickets drops by one.
    await page.eval("document.querySelector('#queueList .queue-row[data-status=\"New\"] .queue-open').click()");
    await page.eval(sleep(200));
    await page.eval("document.getElementById('queueSlimToggle').click()");
    await page.eval("document.getElementById('run').click()");
    await page.eval(sleep(1500));
    c = await page.eval<any>(counts);
    assert.equal(c.nw, start.nw - 1);
    assert.equal(c.rows, c.nw);
    // Convert it: still not New.
    await page.eval("document.getElementById('createWorkOrder').click()");
    await page.eval(sleep(400));
    c = await page.eval<any>(counts);
    assert.equal(c.nw, start.nw - 1);
    // Advance to Invoiced: Complete, waiting to close becomes 1 and the work order stays open.
    for (let i = 0; i < 4; i++) { await page.eval("document.getElementById('roAdvance').click()"); await page.eval(sleep(200)); }
    await page.eval("document.querySelector('.kpi-btn[data-filter=\"completeopen\"]').click()");
    await page.eval(sleep(200));
    c = await page.eval<any>(counts);
    assert.equal(c.filter, "completeopen");
    assert.equal(c.done, 1);
    assert.equal(c.rows, 1);
    assert.equal(await page.eval<string>("document.getElementById('roWoStatus').value"), "Complete, waiting to close");
    // Changing the dropdown away from the Scheduled/Invoiced stage moves it back out.
    await page.eval("(() => { const s = document.getElementById('roWoStatus'); s.value = 'Waiting for Tech'; s.dispatchEvent(new Event('change', { bubbles: true })); })()");
    await page.eval(sleep(300));
    c = await page.eval<any>(counts);
    assert.equal(c.done, 0);
    assert.equal(c.rows, 0);
    assert.equal(await page.eval<string>("document.querySelector('#roStages li.current').textContent"), "Scheduled");
    // Choose the new status: it moves straight to Invoiced and counts again.
    await page.eval("(() => { const s = document.getElementById('roWoStatus'); s.value = 'Complete, waiting to close'; s.dispatchEvent(new Event('change', { bubbles: true })); })()");
    await page.eval(sleep(300));
    c = await page.eval<any>(counts);
    assert.equal(c.done, 1);
    assert.equal(c.rows, 1);
    assert.equal(await page.eval<string>("document.querySelector('#roStages li.current').textContent"), "Invoiced");
    assert.deepEqual(await page.eval("Array.from(document.querySelectorAll('#roWoStatus option')).map((o) => o.value)"),
      ["Waiting for Parts", "Waiting for Tech", "Waiting for Approval", "Tech Assigned", "Tech Working on It", "Complete, waiting to close"]);
    // Move back to Scheduled, advance to Invoiced again, then close it.
    await page.eval("(() => { const s = document.getElementById('roWoStatus'); s.value = 'Tech Assigned'; s.dispatchEvent(new Event('change', { bubbles: true })); })()");
    await page.eval("document.getElementById('roAdvance').click()");
    await page.eval(sleep(200));
    await page.eval(sleep(300));
    c = await page.eval<any>(counts);
    assert.equal(c.done, 1);
    await page.eval("document.querySelector('#queueList .queue-row .queue-close').click()");
    await page.eval(sleep(300));
    c = await page.eval<any>(counts);
    assert.equal(c.done, 0);
    assert.equal(c.rows, 0);
    assert.equal(await page.eval<string>("document.getElementById('roWoStatus').value"), "Completed");
    assert.deepEqual(pageErrors(), []);
  } finally { await page.close(); }
});
