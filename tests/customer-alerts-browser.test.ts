import { test } from "node:test";
import assert from "node:assert/strict";
import { getHtml, hasBrowser, openPage, pageErrors, useBrowser, waitFor } from "./helpers/browser.ts";

useBrowser();

async function openWorkOrder(page: Awaited<ReturnType<typeof openPage>>) {
  await page.eval("document.querySelector('#queueList [data-status=\"Converted to WO\"] .queue-open').click()");
  await waitFor(() => page.eval<boolean>("document.getElementById('repairOrder').getAttribute('data-ro-created') === 'true'"));
}

test("browser: advancing a stage updates the status dropdown and the reverse survives reload", async (t) => {
  if (!hasBrowser()) return t.skip("Chrome not available");
  const page = await openPage("/?account=lone-star-pipeline");
  try {
    await page.eval("localStorage.clear()");
    await openWorkOrder(page);
    const start = await page.eval<any>("({ stage: document.querySelector('#roStages li.current').textContent, status: document.getElementById('roWoStatus').value })");
    await page.eval("document.getElementById('roAdvance').click()");
    const after = await page.eval<any>("({ stage: document.querySelector('#roStages li.current').textContent, status: document.getElementById('roWoStatus').value })");
    assert.notEqual(after.stage, start.stage);
    await page.eval("(() => { const s = document.getElementById('roWoStatus'); s.value = 'Waiting for Parts'; s.dispatchEvent(new Event('change')); })()");
    assert.equal(await page.eval("document.querySelector('#roStages li.current').textContent"), "Scheduled");
    assert.equal(await page.eval("document.getElementById('roWoStatus').value"), "Waiting for Parts");
    const id = await page.eval<string>("document.querySelector('#queueList .queue-row.on').getAttribute('data-queue-id')");
    await page.close();
    const again = await openPage("/?account=lone-star-pipeline");
    try {
      await again.eval("document.querySelector('[data-queue-id=\"" + id + "\"] .queue-open').click()");
      assert.equal(await again.eval("document.getElementById('roWoStatus').value"), "Waiting for Parts");
      assert.equal(await again.eval("document.querySelector('#roStages li.current').textContent"), "Scheduled");
    } finally { await again.close(); }
  } catch (e) {
    try { await page.close(); } catch {}
    throw e;
  }
});

test("browser: creating a work order does not send an estimate alert, and Approve works once", async (t) => {
  if (!hasBrowser()) return t.skip("Chrome not available");
  const page = await openPage("/");
  try {
    await page.eval("localStorage.clear()");
    await page.eval("document.querySelectorAll('#samples .chip')[0].click()");
    await page.eval("document.getElementById('run').click()");
    await waitFor(() => page.eval<boolean>("!document.getElementById('results').hidden"));
    await page.eval("document.getElementById('createWorkOrder').click()");
    await waitFor(() => page.eval<boolean>("document.getElementById('repairOrder').getAttribute('data-ro-created') === 'true'"));
    assert.equal(await page.eval("document.getElementById('alertPhone').hidden && document.getElementById('alertBanner').hidden"), true);
    assert.equal(await page.eval("document.getElementById('woSendEstimate').hidden"), false);
    await page.eval("document.getElementById('woSendEstimate').click()");
    await waitFor(() => page.eval<boolean>("!document.getElementById('alertPhone').hidden || !document.getElementById('alertBanner').hidden"));
    const shown = await page.eval<string>("(document.getElementById('alertPhone').hidden ? document.getElementById('alertBannerMsg') : document.getElementById('alertPhoneMsg')).textContent");
    assert.match(shown, /repair estimate/);
    assert.match(await page.eval<string>("document.body.innerText"), /Simulated · nothing was sent/);
    await page.eval("(document.getElementById('alertApprove') || document.querySelector('#alertPhoneActions button, #alertBannerActions button')).click()");
    await waitFor(() => page.eval<boolean>("document.getElementById('roWoStatus').value === 'Waiting for Tech' || document.getElementById('roWoStatus').value === 'Tech Assigned'"));
    const status = await page.eval<string>("document.getElementById('roWoStatus').value");
    assert.ok(status === "Waiting for Tech" || status === "Tech Assigned");
    assert.match(await page.eval<string>("document.getElementById('custLog').innerText"), /Estimate approved by customer \(simulated\)/);
    await page.eval("document.getElementById('woSendEstimate').click()");
    const approveAgain = await page.eval<boolean>("!!document.getElementById('alertApprove')");
    if (approveAgain) {
      await page.eval("document.getElementById('alertApprove').click()");
    }
    assert.equal(await page.eval<string>("document.getElementById('roWoStatus').value"), status);
    assert.deepEqual(pageErrors(), []);
  } finally { await page.close(); }
});

test("browser: warranty toggle, preference, and no network call when an alert fires", async (t) => {
  if (!hasBrowser()) return t.skip("Chrome not available");
  const page = await openPage("/?account=lone-star-pipeline");
  try {
    await openWorkOrder(page);
    await page.eval("window.__fetches = 0; const orig = window.fetch; window.fetch = function(){ window.__fetches++; return orig.apply(this, arguments); };");
    await page.eval("document.getElementById('woWarranty').click()");
    assert.equal(await page.eval("document.getElementById('woWarranty').checked"), true);
    await page.eval("(() => { const s = document.getElementById('woPref'); s.value = 'Both'; s.dispatchEvent(new Event('change')); })()");
    await page.eval("document.getElementById('woSendUpdate').click()");
    await waitFor(() => page.eval<boolean>("!document.getElementById('alertPhone').hidden || !document.getElementById('alertBanner').hidden"));
    assert.equal(await page.eval("window.__fetches"), 0);
    assert.match(await page.eval<string>("document.getElementById('custLog').innerText"), /General update/);
    await page.eval("location.reload()");
    await waitFor(() => page.eval<boolean>("document.readyState === 'complete'"));
  } finally { try { await page.close(); } catch {} }
});

test("browser: reduced motion does not slide the alert, and viewports do not overflow", async (t) => {
  if (!hasBrowser()) return t.skip("Chrome not available");
  for (const w of [320, 390, 768, 1024, 1440]) {
    const page = await openPage("/", w, 900);
    try {
      const overflow = await page.eval<boolean>("document.documentElement.scrollWidth > window.innerWidth + 1");
      assert.equal(overflow, false, "overflow at " + w);
    } finally { await page.close(); }
  }
  const html = await getHtml();
  assert.match(html, /prefers-reduced-motion:reduce/);
  assert.match(html, /alert-glyph/);
  assert.match(html, /aria-hidden="true"/);
  assert.doesNotMatch(html, /raven/i);
});

test("browser: the decorative notification graphic stays beside the label without overlapping text", async (t) => {
  if (!hasBrowser()) return t.skip("Chrome not available");
  for (const width of [320, 390, 768, 1440]) {
    const page = await openPage("/", width, 900);
    try {
      await page.eval("localStorage.clear()");
      await openWorkOrder(page);
      await page.eval("document.getElementById('woSendUpdate').click()");
      const sel = width <= 760 ? "#alertBanner" : "#alertPhone";
      await waitFor(() => page.eval<boolean>("!document.querySelector('" + sel + "').hidden"));
      const result = await page.eval<any>("(() => { const box = document.querySelector('" + sel + "'); const g = box.querySelector('.alert-glyph'); const slot = g.parentElement; const label = box.querySelector('.alert-sim > span:last-child'); const s = slot.getBoundingClientRect(); const overlap = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5; const targets = [label, box.querySelector('.alert-msg'), box.querySelector('.alert-close'), ...box.querySelectorAll('.alert-actions button, .alert-tabs:not([hidden])')]; const hits = targets.filter(e => overlap(s, e.getBoundingClientRect()) || overlap(g.getBoundingClientRect(), e.getBoundingClientRect())).map(e => e.className || e.id); return { hidden: g.getAttribute('aria-hidden'), attrs: [g.getAttribute('aria-label'), g.getAttribute('title'), g.querySelector('title')], position: getComputedStyle(g).position, clip: getComputedStyle(slot).overflow, gap: label.getBoundingClientRect().left - s.right, hits }; })()");
      assert.equal(result.hidden, "true", String(width));
      assert.deepEqual(result.attrs, [null, null, null]);
      assert.notEqual(result.position, "absolute");
      assert.equal(result.clip, "hidden");
      assert.ok(result.gap >= 8 - 0.5, width + ": " + JSON.stringify(result));
      assert.deepEqual(result.hits, [], width + ": " + JSON.stringify(result));
    } finally { await page.close(); }
  }
  assert.deepEqual(pageErrors(), []);
});
