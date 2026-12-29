import { test } from "node:test";
import assert from "node:assert/strict";
import { MAP_ACCOUNTS, buildSeedQueue, openBreakdownFor } from "../src/queue.ts";
import { HISTORY_PROMPT, DEMO_TODAY, historyRowHtml, repairHistoryFor } from "../src/ro-history.ts";
import { getHtml, hasBrowser, openPage, pageErrors, payloadFrom, useBrowser } from "./helpers/browser.ts";

useBrowser();

// Open counts shown by the Territory Map, recorded independently of MAP_ACCOUNTS.
const MAP_OPEN_COUNTS: Record<string, number> = {
  "heartland-earthworks": 9, "cornbelt-aggregate": 2, "hoosier-site-development": 5, "lakeshore-paving": 1,
  "north-star-excavating": 7, "buckeye-demolition": 3, "gateway-rail-aggregate": 11, "blue-ridge-civil": 4,
  "palmetto-site-works": 8, "lowcountry-marine-dredge": 10, "gulf-coast-storm-recovery": 6, "bluegrass-quarry-group": 2,
  "music-row-concrete": 5, "chattanooga-ridge-grading": 3, "red-river-aggregates": 8, "lone-star-pipeline": 12,
  "alamo-city-earthmoving": 4, "trinity-valley-contractors": 6, "sooner-roadbuilders": 2, "delta-levee-drainage": 4,
  "front-range-quarry": 5, "wasatch-mountain-excavation": 3, "snake-river-infrastructure": 7, "big-sky-aggregate": 3,
  "high-desert-utility": 6, "cheyenne-wind-civil": 1,
};

test("all 26 customers have fixed, completed repair order history with every field", () => {
  const seen = new Set<string>();
  for (const a of MAP_ACCOUNTS) {
    const list = repairHistoryFor(a.id);
    assert.ok(list.length >= 3 && list.length <= 4, a.id);
    assert.deepEqual(list, repairHistoryFor(a.id));
    assert.ok(list.some((r) => r.warranty.flagged) && list.some((r) => !r.warranty.flagged), a.id);
    list.forEach((r, i) => {
      assert.match(r.roNumber, /^RO-\d{5}$/);
      assert.ok(!seen.has(r.roNumber)); seen.add(r.roNumber);
      assert.equal(r.accountName, a.name);
      assert.equal(r.woStatus, "Completed");
      assert.ok(r.completedOn < DEMO_TODAY && r.completedOn > "2025-12-01", r.completedOn);
      if (i) assert.ok(r.completedOn < list[i - 1]!.completedOn);
      for (const v of [r.unit, r.complaint, r.cause, r.correction, r.warranty.label]) assert.ok(v.length > 5);
      assert.ok(r.lines.length >= 2 && r.lines.every((l) => /^\d/.test(l.qty)));
      const row = historyRowHtml(r);
      for (const v of [r.roNumber, r.dateLabel, r.unit, r.complaint, r.cause, r.correction, r.warranty.label, "Completed"]) assert.ok(row.includes(v), v);
    });
    assert.doesNotMatch(JSON.stringify(list), /\$|pric|cost|margin|\brates?\b|total|usd|dollar/i);
  }
  assert.deepEqual(repairHistoryFor("not-a-customer"), []);
});

test("history leaves the seeded queue and all 26 open counts unchanged", async () => {
  const seed = buildSeedQueue();
  assert.equal(Object.keys(MAP_OPEN_COUNTS).length, 26);
  for (const [id, n] of Object.entries(MAP_OPEN_COUNTS)) {
    assert.equal(openBreakdownFor(seed, id).open, n, id);
    const html = await getHtml("/?account=" + id);
    const served = payloadFrom(html, "queue-seed").items;
    assert.deepEqual(served, JSON.parse(JSON.stringify(seed)));
    assert.ok(html.includes('id="accountBannerMeta">' + n + " open · "), id);
    assert.ok(html.includes('aria-labelledby="historyTitle" data-account="' + id + '"'));
    assert.ok(html.indexOf('id="roHistory"') > html.indexOf('id="queueNote"'));
  }
  assert.deepEqual(openBreakdownFor(seed, "lone-star-pipeline"), { open: 12, tickets: 8, workOrders: 4 });
});

test("history section: a prompt without a customer, a note for an unknown one", async () => {
  const home = await getHtml();
  assert.ok(home.includes(HISTORY_PROMPT));
  assert.doesNotMatch(home, /<li class="hist-row" data-history-ro="RO-/);
  assert.equal(Object.keys(payloadFrom(home, "ro-history-data")).length, 26);
  assert.match(await getHtml("/?account=unknown-co"), /There is no repair order history for this account\.<\/div>/);
});

test("browser: past repair orders open read-only in the shared detail and never touch the queue", async (t) => {
  if (!hasBrowser()) return t.skip("Chrome not available");
  const page = await openPage("/?account=lone-star-pipeline");
  try {
    const r = await page.eval(String.raw`(() => {
      const $ = (id) => document.getElementById(id);
      const q = () => [$('queueSummary').textContent, $('queueList').innerHTML, $('queueStatusFilter').innerHTML, localStorage.getItem('triage-queue-v1')].join('|');
      const before = q();
      const btn = document.querySelector('[data-open-history]');
      btn.click();
      const d = $('historyDetail');
      const opened = { inside: d.contains($('repairOrder')), no: $('roNumber').textContent, focus: document.activeElement.id,
        editable: [...d.querySelectorAll('textarea,select,input')].filter((e) => e.offsetParent !== null).length,
        advance: $('roAdvance').hidden, text: d.innerText };
      $('historyClose').click();
      const closed = { home: $('woCard').contains($('repairOrder')), focus: document.activeElement === btn, no: $('roNumber').textContent, ro: $('roCause').readOnly };
      const same = q() === before;
      // An open work order keeps its edits after a visit to history.
      document.querySelector('#queueList [data-status="Converted to WO"] .queue-open').click();
      const wo = $('roNumber').textContent, cause = $('roCause').value;
      btn.click();
      document.querySelector('#queueList [data-status="Converted to WO"] .queue-open').click();
      return { opened, closed, same, restored: $('roNumber').textContent === wo && $('roCause').value === cause && $('woCard').contains($('repairOrder')) && !$('roWoStatus').disabled };
    })()`);
    const first = repairHistoryFor("lone-star-pipeline")[0]!;
    assert.equal(r.opened.inside, true);
    assert.equal(r.opened.no, first.roNumber);
    assert.equal(r.opened.focus, "historyDetailTitle");
    assert.equal(r.opened.editable, 0);
    assert.equal(r.opened.advance, true);
    for (const v of [first.cause, first.correction, first.dateLabel, "Completed"]) assert.ok(r.opened.text.includes(v), v);
    assert.deepEqual(r.closed, { home: true, focus: true, no: "", ro: false });
    assert.equal(r.same, true);
    assert.equal(r.restored, true);
    assert.deepEqual(pageErrors(), []);
  } finally { await page.close(); }
});

test("browser: history follows the customer filter and renders the same rows as the server", async (t) => {
  if (!hasBrowser()) return t.skip("Chrome not available");
  const page = await openPage("/?account=lone-star-pipeline", 390, 800);
  try {
    const r = await page.eval(String.raw`(() => {
      const s = document.getElementById('queueCustomerFilter'), l = document.getElementById('historyList');
      const pick = (v) => { s.value = v; s.dispatchEvent(new Event('change')); };
      const start = l.innerHTML;
      pick('');
      const none = l.children.length;
      pick('lone-star-pipeline');
      return { none, same: l.innerHTML === start, overflow: document.documentElement.scrollWidth > innerWidth };
    })()`);
    assert.deepEqual(r, { none: 0, same: true, overflow: false });
  } finally { await page.close(); }
});

test("served styles have balanced braces", async () => {
  const css = (await getHtml()).match(/<style>([\s\S]*?)<\/style>/)![1]!;
  assert.equal(css.split("{").length, css.split("}").length);
});
