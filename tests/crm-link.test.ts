import { test } from "node:test";
import assert from "node:assert/strict";
import { MAP_ACCOUNTS } from "../src/queue.ts";
import { crmLinkHtml, crmUrlFor } from "../src/crm-link.ts";
import { getHtml, hasBrowser, openPage, pageErrors, useBrowser } from "./helpers/browser.ts";

useBrowser();
const url = (id: string) => "https://map.jmottram-ai.com/?view=crm&account=" + id + "&from=triage";

test("CRM links exist only for known customers", async () => {
  for (const a of MAP_ACCOUNTS) assert.equal(crmUrlFor(a.id), url(a.id));
  for (const bad of [null, undefined, "", "unknown-co", "constructor", "__proto__"]) {
    assert.equal(crmUrlFor(bad), null);
    assert.equal(crmLinkHtml(bad), "");
  }
  assert.doesNotMatch(await getHtml("/?account=unknown-co"), /<a class="crm-link"/);
});

const LINKS = String.raw`[...document.querySelectorAll('#queueList .queue-row, #historyList .hist-row')].map((li) => {
  const a = li.querySelector('a.crm-link');
  return { id: li.getAttribute('data-account') || document.getElementById('roHistory').getAttribute('data-account'), status: li.getAttribute('data-status') || 'history', href: a ? a.href : null };
})`;

test("browser: every ticket, work order and past repair order links to its CRM record", async (t) => {
  if (!hasBrowser()) return t.skip("Chrome not available");
  const page = await openPage("/");
  try {
    assert.equal(await page.eval("document.getElementById('crmContext').hidden"), true);
    await page.eval("(() => { const f = document.getElementById('queueStatusFilter'); f.value = 'all'; f.dispatchEvent(new Event('change')); })()");
    const links = await page.eval(LINKS);
    await page.eval("(() => { const s = document.getElementById('queueCustomerFilter'); s.value = 'lone-star-pipeline'; s.dispatchEvent(new Event('change')); })()");
    links.push(...(await page.eval(LINKS)));
    await page.eval("document.getElementById('queueCustomerClear').click()");
    await page.eval("new Promise((r) => { const w = () => document.querySelector('#samples .chip') ? r() : setTimeout(w, 50); w(); })");
    for (const s of ["New", "Triaged", "Converted to WO", "Closed", "history"]) assert.ok(links.some((l: any) => l.status === s), s);
    for (const l of links) assert.equal(l.href, url(l.id));
    const ctx = await page.eval("(() => { const li = document.querySelector('#queueList .queue-row'); li.querySelector('.queue-open').click(); return [li.getAttribute('data-account'), document.querySelector('#crmContext a').href]; })()");
    assert.equal(ctx[1], url(ctx[0]));
    // A sample with no matching customer gets no link.
    assert.equal(await page.eval("(() => { document.querySelector('#samples .chip').click(); return document.querySelectorAll('#crmContext a').length; })()"), 0);
  } finally { await page.close(); }
});

test("browser: an unknown customer gets no CRM link", async (t) => {
  if (!hasBrowser()) return t.skip("Chrome not available");
  const page = await openPage("/?account=unknown-co");
  try {
    assert.ok((await page.eval("document.querySelectorAll('#queueList .queue-row').length")) > 0);
    assert.equal(await page.eval("document.querySelectorAll('a.crm-link').length"), 0);
    assert.deepEqual(pageErrors(), []);
  } finally { await page.close(); }
});

test("server-rendered CRM links carry from=triage", async () => {
  const html = await getHtml("/?account=lone-star-pipeline");
  const hrefs = [...html.matchAll(/<a class="crm-link" href="([^"]*)"/g)].map((m) => m[1]);
  assert.ok(hrefs.length > 12);
  for (const h of hrefs) assert.equal(h, url("lone-star-pipeline").replace(/&/g, "&amp;"));
});
