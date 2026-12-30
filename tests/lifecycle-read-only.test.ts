import { test } from "node:test";
import assert from "node:assert/strict";
import { hasBrowser, openPage, pageErrors, useBrowser, waitFor, type Page } from "./helpers/browser.ts";

useBrowser();

const evaluate = (page: Page, fn: (...args: any[]) => any, ...args: any[]) =>
  page.eval<any>("(" + fn.toString() + ")(..." + JSON.stringify(args) + ")");

async function findWO(page: Page, stage: number): Promise<{ id: string; ro: string }> {
  return evaluate(page, (stage: number) => {
    const items = JSON.parse(document.getElementById("queue-seed")!.textContent || "{}").items;
    const it = items.find((x: any) => x.status === "Converted to WO" && x.workOrder && x.workOrder.stageIndex === stage);
    return { id: it.id, ro: it.workOrder.roNumber };
  }, stage);
}

async function openWO(page: Page, w: { id: string; ro: string }, board = false) {
  await evaluate(page, (w: { id: string; ro: string }, board: boolean) => {
    const sel = document.getElementById("queueStatusFilter") as HTMLSelectElement;
    sel.value = "open"; sel.dispatchEvent(new Event("change", { bubbles: true }));
    const b = board
      ? Array.from(document.querySelectorAll<HTMLElement>("#woBoardList .wo-board-open")).find(x => (x.textContent || "").startsWith(w.ro + " · "))
      : Array.from(document.querySelectorAll<HTMLElement>("#queueList .queue-row")).find(x => x.dataset.queueId === w.id)?.querySelector<HTMLElement>(".queue-open");
    if (!b) throw new Error("work order not found");
    b.click();
  }, w, board);
}

const choose = (page: Page, status: string) => evaluate(page, (status: string) => {
  const s = document.getElementById("roWoStatus") as HTMLSelectElement;
  s.value = status; s.dispatchEvent(new Event("change", { bubbles: true }));
}, status);

const read = (page: Page) => page.eval<any>("({ stage: document.querySelector('#roStages li[aria-current=step]')?.textContent, label: document.getElementById('roStageLabel').textContent, status: document.getElementById('roWoStatus').value, disabled: document.getElementById('roWoStatus').disabled })");

async function expectState(page: Page, stage: string, status: string) {
  const s = await read(page);
  assert.equal(s.stage, stage, JSON.stringify(s));
  assert.equal(s.status, status, JSON.stringify(s));
  assert.ok(s.label.startsWith("Current stage: " + stage + " "), s.label);
}

async function reopen(path: string, width: number) {
  return openPage(path, width, 900);
}

for (const width of [1440, 390]) {
  test("browser: the read-only lifecycle follows every status dropdown change and persists at " + width + "px", async (t) => {
    if (!hasBrowser()) return t.skip("Chrome not available");
    let page = await openPage("/", width, 900);
    try {
      await page.eval("localStorage.clear()");
      await page.close();
      page = await reopen("/", width);
      const w = await findWO(page, 0);
      await openWO(page, w);
      await expectState(page, "Intake", "Waiting for Approval");
      const controls = await page.eval<any>("({ advance: document.getElementById('roAdvance') !== null, text: document.getElementById('repairOrder').innerText, controls: document.querySelectorAll('#roStages button, #roStages a, #roStages input, #roStages select, #roStages [tabindex]').length })");
      assert.equal(controls.advance, false);
      assert.doesNotMatch(controls.text, /Advance stage/i);
      assert.equal(controls.controls, 0);
      await page.eval("document.querySelectorAll('#roStages li').forEach(function(li){ li.click(); })");
      await expectState(page, "Intake", "Waiting for Approval");

      const steps: [string, string][] = [
        ["Complete, waiting to close", "Invoiced"],
        ["Waiting for Parts", "Scheduled"],
        ["Waiting for Approval", "Estimate"],
        ["Waiting for Tech", "Scheduled"],
        ["Tech Assigned", "Scheduled"],
        ["Tech Working on It", "Scheduled"],
        ["Complete, waiting to close", "Invoiced"],
      ];
      for (const [status, stage] of steps) {
        await choose(page, status);
        await expectState(page, stage, status);
        await page.close();
        page = await reopen("/", width);
        await openWO(page, w, true);
        await expectState(page, stage, status);
      }

      await evaluate(page, (id: string) => {
        const row = Array.from(document.querySelectorAll<HTMLElement>("#queueList .queue-row")).find(x => x.dataset.queueId === id)!;
        row.querySelector<HTMLElement>(".queue-close")!.click();
      }, w.id);
      assert.equal((await read(page)).status, "Completed");
      assert.equal((await read(page)).disabled, true);
      const saved = await page.eval<any>("JSON.parse(localStorage.getItem('triage-queue-v1')).patches[" + JSON.stringify(w.id) + "]");
      assert.equal(saved.status, "Closed");
      assert.equal(saved.workOrder.woStatus, "Completed");
      assert.equal(saved.workOrder.stageIndex, 4);
      assert.deepEqual(pageErrors(), []);
    } finally {
      await page.close();
    }
  });

  test("browser: customer approval moves the lifecycle to Scheduled and persists at " + width + "px", async (t) => {
    if (!hasBrowser()) return t.skip("Chrome not available");
    let page = await openPage("/", width, 900);
    try {
      await page.eval("localStorage.clear()");
      await page.close();
      page = await reopen("/", width);
      for (const stage of [0, 1, 2]) {
        const w = await findWO(page, stage);
        await openWO(page, w, stage === 1);
        const technician = stage === 2;
        if (technician) await page.eval("(() => { const s = document.getElementById('woTech'); s.value = 'Alex Rivera'; s.dispatchEvent(new Event('change', { bubbles: true })); })()");
        await page.eval("document.getElementById('woSendEstimate').click()");
        await waitFor(() => page.eval<boolean>("!!document.getElementById('alertApprove')"));
        assert.equal((await read(page)).status, "Waiting for Approval");
        if (stage === 1) {
          // After a reload, the existing View approval request control reopens the same approval.
          await page.close();
          page = await reopen("/", width);
          await openWO(page, w, true);
          await page.eval("document.getElementById('woViewApproval').click()");
          await waitFor(() => page.eval<boolean>("!!document.getElementById('alertApprove')"));
        }
        await page.eval("document.getElementById('alertApprove').click()");
        const status = technician ? "Tech Assigned" : "Waiting for Tech";
        await expectState(page, "Scheduled", status);
        await page.close();
        page = await reopen("/", width);
        await openWO(page, w);
        await expectState(page, "Scheduled", status);
      }

      // A pending approval opened through the dropdown also moves the lifecycle.
      const other = await page.eval<any>("(() => { const items = JSON.parse(document.getElementById('queue-seed').textContent).items.filter(x => x.status === 'Converted to WO' && x.workOrder.stageIndex === 3); return { id: items[0].id, ro: items[0].workOrder.roNumber }; })()");
      await openWO(page, other);
      await choose(page, "Waiting for Approval");
      await expectState(page, "Estimate", "Waiting for Approval");
      await waitFor(() => page.eval<boolean>("!!document.getElementById('alertApprove')"));
      await page.eval("document.getElementById('alertApprove').click()");
      const after = await read(page);
      assert.equal(after.stage, "Scheduled");
      assert.ok(["Waiting for Tech", "Tech Assigned"].includes(after.status));
      await page.close();
      page = await reopen("/", width);
      await openWO(page, other, true);
      await expectState(page, "Scheduled", after.status);
      assert.deepEqual(pageErrors(), []);
    } finally {
      await page.close();
    }
  });
}
