import { test } from "node:test";
import assert from "node:assert/strict";
import { MAP_ACCOUNTS } from "../src/queue.ts";
import { getHtml, hasBrowser, openPage, pageErrors, useBrowser, waitFor } from "./helpers/browser.ts";

useBrowser();
const options = (html: string) => [...html.match(/<select id="queueCustomerFilter"[^>]*>([\s\S]*?)<\/select>/)![1]!.matchAll(/<option value="([^"]*)"( selected)?>([^<]*)</g)].map((m) => ({ id: m[1]!, on: !!m[2], text: m[3]! }));
const STATE = String.raw`(() => {
  const $ = (id) => document.getElementById(id);
  const rows = [...document.querySelectorAll('#queueList .queue-row')];
  return { sel: $('queueCustomerFilter').value, q: location.search, n: rows.length, ids: [...new Set(rows.map((r) => r.getAttribute('data-account')))],
    summary: $('queueSummary').textContent, banner: !$('accountBanner').hidden, back: $('backToMap').href, hist: $('roHistory').getAttribute('data-account'),
    clear: !$('queueCustomerClear').hidden, crm: [...new Set([...document.querySelectorAll('a.crm-link')].map((a) => new URL(a.href).searchParams.get('account')))] };
})()`;
const set = (id: string, v: string) => "(() => { const s = document.getElementById('" + id + "'); s.value = '" + v + "'; s.dispatchEvent(new Event('change')); })()";

test("customer filter lists All customers, then 26 customers alphabetically with open counts", async () => {
  const html = await getHtml();
  assert.match(html, /<label for="queueCustomerFilter">Customer<\/label>/);
  const o = options(html);
  assert.deepEqual(o[0], { id: "", on: true, text: "All customers" });
  const sorted = MAP_ACCOUNTS.slice().sort((a, b) => a.name.localeCompare(b.name, "en"));
  assert.deepEqual(o.slice(1).map((x) => x.id), sorted.map((a) => a.id));
  sorted.forEach((a, i) => assert.ok(o[i + 1]!.text.endsWith("(" + a.openCount + ")")));
  assert.deepEqual(options(await getHtml("/?account=lone-star-pipeline")).filter((x) => x.on).map((x) => x.id), ["lone-star-pipeline"]);
  assert.deepEqual(options(await getHtml("/?account=unknown-co")).filter((x) => x.on).map((x) => x.id), ["unknown-co"]);
  assert.equal(options(await getHtml("/?account=%3Cbad%3E"))[0]!.on, true);
});

test("browser: choosing a customer filters the queue and moves the URL, history and links with it", async (t) => {
  if (!hasBrowser()) return t.skip("Chrome not available");
  const page = await openPage("/?from=inventory");
  try {
    const steps = await page.eval("history.length");
    await page.eval("window.__same = 1");
    const counts = await page.eval(String.raw`(() => { const s = document.getElementById('queueCustomerFilter'); const out = {};
      for (const o of [...s.options].slice(1)) { s.value = o.value; s.dispatchEvent(new Event('change')); out[o.value] = document.querySelectorAll('#queueList .queue-row').length; }
      return out; })()`);
    for (const a of MAP_ACCOUNTS) assert.equal(counts[a.id], a.openCount, a.id);
    await page.eval(set("queueCustomerFilter", "lone-star-pipeline"));
    const s = await page.eval(STATE);
    assert.deepEqual(s, { sel: "lone-star-pipeline", q: "?account=lone-star-pipeline&from=inventory", n: 12, ids: ["lone-star-pipeline"],
      summary: "12 open · 8 tickets · 4 work orders for this account · showing 12", banner: true, back: "https://map.jmottram-ai.com/?account=lone-star-pipeline",
      hist: "lone-star-pipeline", clear: true, crm: ["lone-star-pipeline"] });
    await page.eval(set("queueStatusFilter", "Converted to WO"));
    assert.equal((await page.eval(STATE)).n, 4);
    await page.eval("document.getElementById('queueCustomerClear').click()");
    const c = await page.eval(STATE);
    assert.deepEqual([c.sel, c.q, c.banner, c.hist, c.clear], ["", "?from=inventory", false, "", false]);
    assert.equal(await page.eval("document.getElementById('queueStatusFilter').value"), "Converted to WO");
    assert.equal(await page.eval("document.activeElement.id"), "queueCustomerFilter");
    assert.equal(await page.eval("history.length"), steps);
    assert.equal(await page.eval("window.__same"), 1);
  } finally { await page.close(); }
});

test("browser: a deep link selects the customer, and the empty state offers a way out", async (t) => {
  if (!hasBrowser()) return t.skip("Chrome not available");
  const page = await openPage("/?account=lakeshore-paving&accountName=Lakeshore%20Paving%20Partners", 320, 700);
  try {
    assert.equal((await page.eval(STATE)).sel, "lakeshore-paving");
    const m = await page.eval("({ h: document.getElementById('queueCustomerFilter').offsetHeight, c: document.getElementById('queueCustomerClear').offsetHeight, o: document.documentElement.scrollWidth > innerWidth })");
    assert.ok(m.h >= 44 && m.c >= 44 && !m.o, JSON.stringify(m));
    await page.eval(set("queueStatusFilter", "Converted to WO"));
    assert.match(await page.eval("document.querySelector('.queue-empty').textContent"), /Nothing for Lakeshore Paving Partners/);
    await page.eval("document.querySelectorAll('.queue-empty button')[1].click()");
    const s = await page.eval(STATE);
    assert.deepEqual([s.sel, s.q], ["", ""]);
  } finally { await page.close(); }
});

test("browser: a new ticket is filed under the selected customer", async (t) => {
  if (!hasBrowser()) return t.skip("Chrome not available");
  const page = await openPage("/");
  try {
    await page.eval(set("queueCustomerFilter", "blue-ridge-civil"));
    await page.eval("(() => { const x = document.getElementById('text'); x.value = 'Our excavator is down with a hydraulic leak.'; x.dispatchEvent(new Event('input')); document.getElementById('run').click(); })()");
    await waitFor(() => page.eval<boolean>("!document.getElementById('results').hidden"));
    assert.equal(await page.eval("JSON.parse(localStorage.getItem('triage-queue-v1')).added[0].accountId"), "blue-ridge-civil");
    assert.equal((await page.eval(STATE)).n, 5);
    assert.equal(await page.eval("document.querySelector('#queueCustomerFilter option:checked').textContent"), "Blue Ridge Civil (5)");
    await page.eval("localStorage.clear()");
  } finally { await page.close(); }
});

test("browser: an unknown account stays scoped and can be cleared", async (t) => {
  if (!hasBrowser()) return t.skip("Chrome not available");
  const page = await openPage("/?account=unknown-co");
  try {
    assert.equal((await page.eval(STATE)).sel, "unknown-co");
    await page.eval("document.getElementById('queueCustomerClear').click()");
    assert.equal((await page.eval(STATE)).sel, "");
    assert.deepEqual(pageErrors(), []);
  } finally { await page.close(); }
});

test("browser: served queue rows match the rows the script renders", async (t) => {
  if (!hasBrowser()) return t.skip("Chrome not available");
  const html = await getHtml("/?account=lone-star-pipeline");
  const served = [...html.matchAll(/<li class="queue-row[^"]*" data-queue-id="([^"]+)"[\s\S]*?<\/li>/g)].map((m) => m[0].replace(/<[^>]+>/g, ""));
  const page = await openPage("/?account=lone-star-pipeline");
  try {
    assert.deepEqual(await page.eval("[...document.querySelectorAll('#queueList li')].map((li) => li.textContent)"), served);
  } finally { await page.close(); }
});

test("browser: Clear customer resets the address, headings, history and focus", async (t) => {
  if (!hasBrowser()) return t.skip("Chrome not available");
  const page = await openPage("/?account=lone-star-pipeline&accountName=X&openTickets=12");
  try {
    await page.eval(set("queueStatusFilter", "wo:Completed"));
    assert.match(await page.eval("document.querySelector('.queue-empty').textContent"), /past repair orders are in the history below/);
    assert.match((await page.eval(STATE)).summary, /^12 open .* showing 0$/);
    const other = await page.eval("Array.from(document.getElementById('queueCustomerFilter').options).map((o) => o.value).filter((v) => v && v !== 'lone-star-pipeline')[0]");
    await page.eval(set("queueCustomerFilter", other));
    const [msg, n] = await page.eval("[document.querySelector('.queue-empty')?.textContent || '', document.querySelectorAll('#historyList .hist-row').length]");
    assert.ok(n > 0 && msg.includes("Their " + n + " past"), msg);
    await page.eval("document.getElementById('queueCustomerClear').click()");
    const r = await page.eval("[location.search, document.getElementById('queueTitle').textContent, document.getElementById('historyTitle').textContent, document.getElementById('sampleLabel').textContent, document.getElementById('accountBanner').hidden, document.activeElement.id]");
    assert.deepEqual(r, ["", "Service queue · tickets & work orders", "Repair order history", "Try a synthetic sample", true, "queueCustomerFilter"]);
  } finally { await page.close(); }
});

test("browser: dismissing the handoff after clearing does not bring the customer back", async (t) => {
  if (!hasBrowser()) return t.skip("Chrome not available");
  const page = await openPage("/?account=lone-star-pipeline&from=map");
  try {
    await page.eval("document.getElementById('queueCustomerClear').click(); document.getElementById('suiteDismiss').click()");
    assert.equal(await page.eval("location.search"), "");
  } finally { await page.close(); }
});
