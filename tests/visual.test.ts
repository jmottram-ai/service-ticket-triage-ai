import vm from "node:vm";
import { test } from "node:test";
import assert from "node:assert/strict";
import { APP_NAME, APP_SHORT_NAME } from "../src/brand.ts";
import { MAP_ACCOUNTS, buildSeedQueue, openBreakdownFor } from "../src/queue.ts";
import { summaryCounts } from "../src/summary-tiles.ts";
import { getHtml, hasBrowser, openPage, payloadFrom, useBrowser } from "./helpers/browser.ts";

useBrowser();
const served = (html: string) => [...html.matchAll(/<(?:dd|span) class="value" id="kpi\w+">(\d+)<\/(?:dd|span)>/g)].map((m) => +m[1]);
const LIVE = "[...document.querySelectorAll('#summaryTiles .value')].map((e) => +e.textContent)";
const set = (id: string, v: string) => "(() => { const s = document.getElementById('" + id + "'); s.value = '" + v + "'; s.dispatchEvent(new Event('change')); })()";

test("one product name feeds the header, title, meta tags and structured data", async () => {
  const html = await getHtml();
  assert.ok(html.includes("<h1>" + APP_NAME.replace(/&/g, "&amp;") + "</h1>"));
  assert.ok(html.includes("<title>" + APP_SHORT_NAME + " | "));
  assert.ok(html.includes('property="og:title" content="' + APP_SHORT_NAME + " | "));
  assert.ok(html.includes('name="twitter:title" content="' + APP_SHORT_NAME + " | "));
  assert.equal(JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1]).name, APP_NAME);
});

test("header carries the detail line and controls; the paste sentence sits in the input card", async () => {
  const html = await getHtml();
  const head = html.slice(html.indexOf("<header>"), html.indexOf("</header>"));
  assert.match(head, /Ticket intake · Customer filter · Work orders with the 3 Cs · 100% synthetic data/);
  assert.match(head, /Updated Dec 30[\s\S]*How this works[\s\S]*Demo Mode · \$0[\s\S]*>GitHub</);
  assert.doesNotMatch(head, /Paste a messy/);
  assert.match(html, /<h2 id="workspaceHeading" tabindex="-1">1 · Input<\/h2>\s*<p class="input-intro">Paste a messy/);
});

test("served tiles match the queue counts for every customer", async () => {
  const seed = buildSeedQueue();
  for (const id of [null, ...MAP_ACCOUNTS.map((a) => a.id)]) {
    const html = await getHtml(id ? "/?account=" + id : "/");
    const b = openBreakdownFor(seed, id);
    const n = (s: string) => seed.filter((i) => (!id || i.accountId === id) && i.status === "Converted to WO" && i.workOrder?.woStatus === s).length;
    const overdue = seed.filter((i) => (!id || i.accountId === id) && i.status !== "Closed" && (i.seedAgeHours || 0) >= 24).length;
    const newTickets = seed.filter((i) => (!id || i.accountId === id) && i.status === "New").length;
    const completeOpen = seed.filter((i) => (!id || i.accountId === id) && i.status === "Converted to WO" && !!i.workOrder && i.workOrder.woStatus === "Complete, waiting to close").length;
    assert.deepEqual(served(html), [b.tickets, b.workOrders, n("Waiting for Parts"), n("Waiting for Approval"), overdue, newTickets, completeOpen]);
  }
});

test("browser: tiles follow the customer filter and queue changes", async (t) => {
  if (!hasBrowser()) return t.skip("Chrome not available");
  const page = await openPage("/");
  try {
    assert.deepEqual(await page.eval(LIVE), served(await getHtml()));
    assert.equal(await page.eval("document.querySelectorAll('#summaryTiles a, #summaryTiles button').length"), 8);
    assert.deepEqual(await page.eval("[...document.querySelectorAll('#summaryTiles button.kpi-btn')].map((b) => b.getAttribute('data-filter'))"), ["opentickets", "openwos", "wo:Waiting for Parts", "wo:Waiting for Approval", "noupdate", "newtickets", "completeopen"]);
    await page.eval(set("queueCustomerFilter", "lone-star-pipeline"));
    const start = served(await getHtml("/?account=lone-star-pipeline"));
    assert.deepEqual(await page.eval(LIVE), start);
    for (const [s, i] of [["Waiting for Parts", 2], ["Waiting for Approval", 3]] as const) {
      await page.eval(set("queueStatusFilter", "wo:" + s));
      assert.equal(await page.eval("document.querySelectorAll('#queueList .queue-row').length"), start[i]);
    }
    await page.eval(set("queueStatusFilter", "open"));
    await page.eval("document.querySelector('#queueList .queue-row[data-status=\"New\"] .queue-close').click()");
    assert.equal((await page.eval(LIVE))[0], start[0] - 1);
    await page.eval("localStorage.clear()");
  } finally { await page.close(); }
});

test("saved edits are applied to the tiles before first paint", async () => {
  const seed = buildSeedQueue();
  const mine = seed.filter((i) => i.accountId === "lone-star-pipeline");
  const wo = mine.find((i) => i.workOrder)!, tk = mine.find((i) => !i.workOrder)!;
  const patches: Record<string, any> = { [wo.id]: { workOrder: { ...wo.workOrder, woStatus: "Waiting for Parts" } }, [tk.id]: { status: "Converted to WO", workOrder: { woStatus: "old" } } };
  const added: any[] = [{ ...tk, id: "x1" }, { ...tk, id: "x2", accountId: null }];
  const live = [...seed.map((i) => ({ ...i, ...patches[i.id] })), ...added];
  for (const id of [null, "lone-star-pipeline"]) {
    const html = await getHtml(id ? "/?account=" + id : "/");
    const js = html.match(/id="summary-seed">[^<]*<\/script><script>([\s\S]*?)<\/script>/)![1]!;
    const els: Record<string, any> = { "summary-seed": { textContent: JSON.stringify(payloadFrom(html, "summary-seed")) } };
    vm.runInNewContext(js, { localStorage: { getItem: () => JSON.stringify({ patches, added }) }, document: { getElementById: (k: string) => (els[k] ||= {}) } });
    assert.deepEqual(["kpiTickets", "kpiWorkOrders", "kpiParts", "kpiApproval"].map((k) => els[k].textContent), summaryCounts(live, id).slice(0, 4));
  }
});

test("browser: desktop queue rows are about 56px and phone rows keep 44px targets", async (t) => {
  if (!hasBrowser()) return t.skip("Chrome not available");
  const d = await openPage("/", 1440, 900);
  try { const h = await d.eval("document.querySelector('.queue-row').offsetHeight"); assert.ok(h >= 54 && h <= 96, String(h)); } finally { await d.close(); }
  const m = await openPage("/", 390, 844);
  try { assert.ok(await m.eval("[...document.querySelectorAll('.queue-row:first-child .queue-open, .queue-row:first-child a')].every((e) => e.offsetHeight >= 44)")); } finally { await m.close(); }
});
