import { test } from "node:test";
import assert from "node:assert/strict";
import { hasBrowser, openPage, pageErrors, useBrowser } from "./helpers/browser.ts";

useBrowser();

for (const width of [320, 390, 768, 1440]) {
  test("browser: summary categories stay on one line and toggle filters at " + width + "px", async (t) => {
    if (!hasBrowser()) return t.skip("Chrome not available");
    const page = await openPage("/", width, 900);
    try {
      const filters = ["opentickets", "openwos", "wo:Waiting for Parts", "wo:Waiting for Approval", "noupdate", "newtickets", "completeopen"];
      const layout = await page.eval<any>("(() => { const root = document.getElementById('summaryTiles'); const bs = [...root.querySelectorAll('.kpi-btn')]; const cs = getComputedStyle(root); return { filters: bs.map(b => b.dataset.filter), tops: bs.map(b => Math.round(b.getBoundingClientRect().top)), heights: bs.map(b => Math.round(b.getBoundingClientRect().height)), visible: bs.every(b => { const r = b.getBoundingClientRect(), q = root.getBoundingClientRect(); return r.left >= q.left - 1 && r.right <= q.right + 1; }), overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth, scroll: root.scrollWidth > root.clientWidth, overflowX: cs.overflowX, snap: cs.scrollSnapType, mask: cs.maskImage || cs.webkitMaskImage }; })()");
      assert.deepEqual(layout.filters, filters);
      assert.ok(Math.max(...layout.tops) - Math.min(...layout.tops) <= 1, JSON.stringify(layout));
      assert.equal(layout.overflow, false);
      if (width <= 760) {
        assert.ok(layout.heights.every((h: number) => h >= 44));
        assert.equal(layout.scroll, true);
        assert.equal(layout.overflowX, "auto");
        assert.match(layout.snap, /x mandatory/);
        assert.match(layout.mask, /linear-gradient/);
      } else {
        assert.equal(layout.visible, true, JSON.stringify(layout));
      }
      const all = await page.eval<number>("document.querySelectorAll('#queueList .queue-row').length");
      for (const f of filters) {
        await page.eval("(() => { const b = document.querySelector('.kpi-btn[data-filter=" + JSON.stringify(f) + "]'); b.click(); })()");
        const on = await page.eval<any>("({ filter: document.getElementById('queueStatusFilter').value, pressed: [...document.querySelectorAll('.kpi-btn')].filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.filter), rows: document.querySelectorAll('#queueList .queue-row').length, count: +document.querySelector('.kpi-btn[data-filter=" + JSON.stringify(f) + "] .value').textContent })");
        assert.deepEqual(on.pressed, [f]);
        assert.equal(on.filter, f);
        assert.equal(on.rows, on.count, f);
        await page.eval("document.querySelector('.kpi-btn[aria-pressed=true]').click()");
        assert.equal(await page.eval("document.getElementById('queueStatusFilter').value"), "open");
        assert.equal(await page.eval("document.querySelectorAll('.kpi-btn[aria-pressed=true]').length"), 0);
        assert.equal(await page.eval("document.querySelectorAll('#queueList .queue-row').length"), all);
      }
      assert.deepEqual(pageErrors(), []);
    } finally { await page.close(); }
  });
}
