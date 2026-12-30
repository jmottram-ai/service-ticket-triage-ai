import { test } from "node:test";
import assert from "node:assert/strict";
import { MAP_ACCOUNTS } from "../src/queue.ts";
import { humanizeAccountSlug, parseAccountQuery } from "../src/account-context.ts";
import { getHtml, hasBrowser, openPage, payloadFrom, useBrowser } from "./helpers/browser.ts";

useBrowser();
const esc = (s: string) => s.replace(/&/g, "&amp;");

test("all 26 known accounts use their full name, whatever the URL carries", async () => {
  for (const a of MAP_ACCOUNTS) {
    for (const extra of ["", "&accountName=Someone%20Else", "&from=map"]) {
      const html = await getHtml("/?account=" + a.id + extra);
      const n = esc(a.name);
      assert.equal(payloadFrom(html, "account-deep-link").accountName, a.name);
      assert.ok(html.includes('id="accountBannerName">' + n + "<"), a.id);
      assert.ok(html.includes('id="queueTitle">Service queue · ' + n + "<"), a.id);
      assert.ok(html.includes("Repair order history · " + n + "<"), a.id);
      assert.ok(html.includes(" selected>" + n + " ("), a.id);
      assert.doesNotMatch(html, /Someone Else/);
    }
  }
});

test("unknown accounts keep the name from the URL or the slug", () => {
  assert.equal(parseAccountQuery(new URLSearchParams("account=new-co&accountName=New%20Company"))!.accountName, "New Company");
  assert.equal(parseAccountQuery(new URLSearchParams("account=new-co"))!.accountName, humanizeAccountSlug("new-co"));
});

test("browser: headings keep the full name after the script runs", async (t) => {
  if (!hasBrowser()) return t.skip("Chrome not available");
  const page = await openPage("/?account=lone-star-pipeline&from=field-sales");
  try {
    assert.deepEqual(await page.eval("['accountBannerName','queueTitle'].map((i) => document.getElementById(i).textContent)"),
      ["Lone Star Pipeline Services", "Service queue · Lone Star Pipeline Services"]);
  } finally { await page.close(); }
});

test("browser: a plain ?account= link goes back to Field Sales with the same customer", async (t) => {
  if (!hasBrowser()) return t.skip("Chrome not available");
  const page = await openPage("/?account=lone-star-pipeline");
  try {
    const [text, href, hidden] = await page.eval("(() => { const a = document.getElementById('backToMap'); return [a.textContent, a.href, a.hidden]; })()");
    assert.equal(text, "← Back to Field Sales");
    assert.equal(hidden, false);
    const u = new URL(href);
    assert.equal(u.origin, "https://map.jmottram-ai.com");
    assert.equal(u.searchParams.get("account"), "lone-star-pipeline");
  } finally { await page.close(); }
});
