import { test } from "node:test";
import assert from "node:assert/strict";
import { SUITE_APPS, SUITE_BAR_CSS, SUITE_BAR_JS, parseFrom, suiteBarHtml } from "../src/suite-bar.ts";
import { UI_HTML } from "../src/ui.ts";
import { getHtml, hasBrowser, openPage, pageErrors, useBrowser } from "./helpers/browser.ts";

useBrowser();
const handoff = (html: string) => (html.match(/<div class="suite-handoff"[\s\S]*?<\/div>/) || [""])[0];

test("suite bar lists the five demos in order and marks the current one", async () => {
  assert.deepEqual(SUITE_APPS.map((a) => a.label), ["Field Sales", "Service Coordinator", "Inventory"]);
  const html = await getHtml();
  assert.ok(html.indexOf('id="suiteTop"') < html.indexOf("<header>"));
  assert.match(html, /<span class="suite-item suite-current" aria-current="page">Service Coordinator<\/span>/);
  assert.ok(html.includes('href="https://map.jmottram-ai.com/?from=triage">Field Sales'));
  assert.equal((html.match(/class="suite-item/g) ?? []).length, 5);
  assert.ok(html.includes('href="https://inventory.jmottram-ai.com/?from=triage" title="Parts Inventory &amp; Controls" aria-label="Parts Inventory &amp; Controls">Inventory'));
  assert.match(suiteBarHtml("inventory"), /aria-current="page" title="Parts Inventory &amp; Controls" aria-label="Parts Inventory &amp; Controls">Inventory/);
  for (const a of SUITE_APPS) assert.ok(SUITE_BAR_JS.includes("'" + a.id + "': ['" + (a.fullName || a.label) + "', '" + a.url + "']"));
  assert.doesNotMatch(SUITE_BAR_CSS, /position:\s*(fixed|sticky)/);
});

test("only known ?from= values show a banner, and raw values are never echoed", async () => {
  assert.equal(handoff(await getHtml()), "");
  for (const bad of ["triage", "evil-value", "<script>x<\/script>", "constructor", "MAP", ""]) {
    assert.equal(parseFrom(bad, "triage"), null);
    assert.equal(await getHtml("/?from=" + encodeURIComponent(bad)), UI_HTML);
  }
  const inv = handoff(await getHtml("/?from=inventory"));
  assert.match(inv, /You came here from <strong>Parts Inventory & Controls<\/strong>/);
  assert.match(inv, /href="https:\/\/inventory\.jmottram-ai\.com\/">← Back to Parts Inventory & Controls/);
  const old = handoff(await getHtml("/?from=map"));
  assert.match(old, /from <strong>Field Sales<\/strong>/);
  assert.match(old, /← Back to Field Sales/);
  assert.equal(old, handoff(await getHtml("/?from=field-sales")));
});

test("an account page never shows two back links", async () => {
  for (const f of ["map", "field-sales"]) {
    const fs = await getHtml("/?account=lone-star-pipeline&from=" + f);
    assert.ok(handoff(fs).includes('href="https://map.jmottram-ai.com/?account=lone-star-pipeline"'));
    assert.match(fs, /<a hidden data-suite-restore id="backToMap"/);
  }
  assert.doesNotMatch(handoff(await getHtml("/?account=unknown-co&from=field-sales")), /unknown-co/);
});

test("browser: bars scroll away, the header stays, and dismissing restores the back link", async (t) => {
  if (!hasBrowser()) return t.skip("Chrome not available");
  for (const w of [390, 1280]) {
    const page = await openPage("/?account=lone-star-pipeline&from=field-sales", w, 800);
    try {
      const r = await page.eval(String.raw`(() => {
        const top = document.getElementById('suiteTop');
        const start = top.getBoundingClientRect().top;
        scrollTo(0, 600);
        const gone = top.getBoundingClientRect().bottom < 0;
        const fixed = (w < 761 ? document.querySelector('.brand-lockup') : document.querySelector('header')).getBoundingClientRect().top;
        scrollTo(0, 0);
        document.getElementById('suiteDismiss').click();
        return { start, gone, fixed, left: !!document.getElementById('suiteHandoff'), q: location.search, back: document.getElementById('backToMap').hidden, focus: document.activeElement.className };
      })()`.replace("w < 761", "innerWidth < 761"));
      assert.deepEqual(r, { start: w < 761 ? 60 : 0, gone: true, fixed: 0, left: false, q: "?account=lone-star-pipeline", back: false, focus: "suite-item" });
    } finally { await page.close(); }
  }
  assert.deepEqual(pageErrors(), []);
});
