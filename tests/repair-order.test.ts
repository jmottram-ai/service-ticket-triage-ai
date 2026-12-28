import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { handleRequest } from "../src/index.ts";
import {
  buildRepairOrder,
  createRoSession,
  reduceRoSession,
  RO_STAGES,
} from "../src/repair-order.ts";
import { demoTriage, SAMPLE_TICKETS } from "../src/triage.ts";

export const HARD_REQUIREMENT =
  'HARD REQUIREMENT (Jason): the ticket must NOT auto-create the work order/RO. Loading, triaging, or deep-linking a ticket never creates one. The ticket shows an explicit, clearly labeled "Create Work Order" button; only clicking it creates the RO.';

const DEEP_LINK = "/?account=heartland-earthworks&accountName=Heartland%20Earthworks&openTickets=9";

// ---------------------------------------------------------------------------
// Lifecycle unit tests (same functions the browser runs)
// ---------------------------------------------------------------------------

test("lifecycle: a fresh session has no repair order", () => {
  assert.equal(createRoSession().repairOrder, null);
});

test("lifecycle: loading, deep-linking, and triaging never create a repair order", () => {
  let s = createRoSession();
  for (const type of ["load", "deepLink", "triage", "load", "triage", "deepLink", "triage"] as const) {
    s = reduceRoSession(s, { type, ticketKey: "t1" });
    assert.equal(s.repairOrder, null, type + " must not create an RO");
  }
});

test("lifecycle: advancing stages before creation does nothing", () => {
  let s = reduceRoSession(createRoSession(), { type: "triage" });
  s = reduceRoSession(s, { type: "advanceStage" });
  assert.equal(s.repairOrder, null);
});

test("lifecycle: clicking Create Work Order before triage does not create a repair order", () => {
  let s = reduceRoSession(createRoSession(), { type: "load", ticketKey: "t1" });
  s = reduceRoSession(s, { type: "clickCreateWorkOrder", triage: {}, context: {} });
  assert.equal(s.repairOrder, null);
});

test("lifecycle: a repair order is created only after the explicit click on a triaged ticket", () => {
  const text = SAMPLE_TICKETS[0]!.text;
  let s = reduceRoSession(createRoSession(), { type: "load", ticketKey: "s1" });
  s = reduceRoSession(s, { type: "triage", ticketKey: "s1" });
  assert.equal(s.repairOrder, null);
  s = reduceRoSession(s, { type: "clickCreateWorkOrder", triage: demoTriage(text), context: { ticketText: text } });
  assert.ok(s.repairOrder);
  assert.match(s.repairOrder!.roNumber, /^RO-\d{6}$/);
  assert.equal(s.repairOrder!.stageIndex, 0);
  assert.deepEqual(s.repairOrder!.stages, [...RO_STAGES]);
});

test("lifecycle: loading or re-triaging another ticket clears a previously created repair order", () => {
  const text = SAMPLE_TICKETS[0]!.text;
  let s = reduceRoSession(createRoSession(), { type: "triage" });
  s = reduceRoSession(s, { type: "clickCreateWorkOrder", triage: demoTriage(text), context: { ticketText: text } });
  assert.ok(s.repairOrder);
  assert.equal(reduceRoSession(s, { type: "load" }).repairOrder, null);
  assert.equal(reduceRoSession(s, { type: "triage" }).repairOrder, null);
  assert.equal(reduceRoSession(s, { type: "deepLink" }).repairOrder, null);
});

test("repair order content: account deep link name, equipment, stages, warranty flag, parts and labor lines, no pricing", () => {
  const warranty = SAMPLE_TICKETS.find((x) => x.id === "warranty-claim-inquiry")!;
  const ro = buildRepairOrder(demoTriage(warranty.text), { ticketText: warranty.text });
  assert.equal(ro.accountName, "Northline Aggregates");
  assert.match(ro.equipment, /Compact Track Loader/);
  assert.ok(ro.complaint.length > 0);
  assert.equal(ro.warranty.flagged, true);
  assert.deepEqual(ro.stages, ["Intake", "Estimate", "Customer Approval", "Scheduled", "Invoiced"]);
  assert.equal(ro.lines[0]!.type, "Labor");
  assert.ok(ro.lines.some((l) => l.type === "Parts"));
  const linked = buildRepairOrder(demoTriage(warranty.text), { ticketText: warranty.text, accountName: "Heartland Earthworks" });
  assert.equal(linked.accountName, "Heartland Earthworks");
  const json = JSON.stringify(ro);
  assert.doesNotMatch(json, /\$|price|margin|rate|total/i);
  const skid = SAMPLE_TICKETS[0]!;
  assert.equal(buildRepairOrder(demoTriage(skid.text), { ticketText: skid.text }).warranty.flagged, false);
});

test("README feature section states the hard requirement verbatim", () => {
  const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
  assert.ok(readme.includes(HARD_REQUIREMENT), "README must contain the verbatim hard requirement");
});

// ---------------------------------------------------------------------------
// Real-browser tests against the Worker handler (headless Chrome via DevTools protocol)
// ---------------------------------------------------------------------------

let server: Server;
let base = "";
let chrome: ChildProcess | null = null;
let cdp: Cdp | null = null;
const chromeBin = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => existsSync(p));

class Cdp {
  ws: WebSocket;
  id = 0;
  pending = new Map<number, { res: (v: any) => void; rej: (e: any) => void }>();
  errors: string[] = [];
  constructor(ws: WebSocket) {
    this.ws = ws;
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const p = this.pending.get(msg.id)!;
        this.pending.delete(msg.id);
        if (msg.error) p.rej(new Error(JSON.stringify(msg.error)));
        else p.res(msg.result);
      } else if (msg.method === "Runtime.exceptionThrown") {
        this.errors.push(JSON.stringify(msg.params.exceptionDetails));
      }
    });
  }
  send(method: string, params: Record<string, unknown> = {}, sessionId?: string): Promise<any> {
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  }
}

async function waitFor<T>(fn: () => Promise<T | undefined | null | false>, ms = 15000): Promise<T> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = await fn().catch(() => undefined);
    if (v) return v as T;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("timeout waiting for condition");
}

before(async () => {
  server = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const body = chunks.length ? Buffer.concat(chunks) : undefined;
    const request = new Request("http://localhost" + req.url, {
      method: req.method,
      headers: req.headers as Record<string, string>,
      body: body && req.method !== "GET" && req.method !== "HEAD" ? body : undefined,
    });
    const response = await handleRequest(request);
    res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
    res.end(Buffer.from(await response.arrayBuffer()));
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
  const addr = server.address();
  base = "http://localhost:" + (typeof addr === "object" && addr ? addr.port : 0);

  if (!chromeBin) return;
  const dir = mkdtempSync(join(tmpdir(), "ro-chrome-"));
  chrome = spawn(chromeBin, [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--remote-debugging-port=0",
    "--user-data-dir=" + dir,
    "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"] });
  let stderr = "";
  chrome.stderr!.on("data", (d) => (stderr += String(d)));
  const wsUrl = await waitFor(async () => {
    const m = /DevTools listening on (ws:\/\/\S+)/.exec(stderr);
    return m ? m[1] : null;
  });
  const ws = new WebSocket(wsUrl);
  await new Promise((r, j) => {
    ws.addEventListener("open", r);
    ws.addEventListener("error", j);
  });
  cdp = new Cdp(ws);
});

after(async () => {
  try { cdp?.ws.close(); } catch {}
  chrome?.kill("SIGKILL");
  await new Promise<void>((r) => server.close(() => r()));
});

interface Page {
  sessionId: string;
  eval<T = any>(expr: string): Promise<T>;
  close(): Promise<void>;
}

async function openPage(path: string, width = 1280, height = 900): Promise<Page> {
  const { targetId } = await cdp!.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await cdp!.send("Target.attachToTarget", { targetId, flatten: true });
  await cdp!.send("Runtime.enable", {}, sessionId);
  await cdp!.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 600 }, sessionId);
  const page: Page = {
    sessionId,
    async eval<T>(expr: string): Promise<T> {
      const r = await cdp!.send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }, sessionId);
      if (r.exceptionDetails) throw new Error("page error: " + JSON.stringify(r.exceptionDetails));
      return r.result.value as T;
    },
    async close() {
      await cdp!.send("Target.closeTarget", { targetId });
    },
  };
  await cdp!.send("Page.navigate", { url: base + path }, sessionId);
  await waitFor(() => page.eval<boolean>("document.readyState === 'complete' && document.querySelectorAll('#samples .chip').length > 0"));
  return page;
}

const RO_STATE = `(() => {
  const p = document.getElementById('repairOrder');
  return {
    created: p.getAttribute('data-ro-created'),
    visible: !p.hidden && p.offsetParent !== null,
    roNumber: document.getElementById('roNumber').textContent,
    buttonVisible: (() => { const b = document.getElementById('createWorkOrder'); return !!b && b.offsetParent !== null; })(),
    buttonLabel: (document.getElementById('createWorkOrder') || {}).textContent || ''
  };
})()`;

async function triageFirstSample(page: Page) {
  await page.eval("document.querySelectorAll('#samples .chip')[0].click()");
  await page.eval("document.getElementById('run').click()");
  await waitFor(() => page.eval<boolean>("!document.getElementById('results').hidden"));
}

function assertNoRo(state: any, when: string) {
  assert.equal(state.created, "false", "RO must not exist " + when);
  assert.equal(state.visible, false, "RO panel must be hidden " + when);
  assert.equal(state.roNumber, "", "no RO number " + when);
}

test("browser: landing view shows the New cue and no repair order", async (t) => {
  if (!cdp) return t.skip("Chrome not available");
  const page = await openPage("/");
  try {
    const cue = await page.eval<string>("document.getElementById('roCue').textContent");
    assert.match(cue, /New/);
    assert.match(cue, /Create Work Order/);
    assertNoRo(await page.eval(RO_STATE), "on landing");
  } finally { await page.close(); }
});

test("browser: (a) no RO after a ticket loads or is triaged; (b) RO created only after clicking Create Work Order", async (t) => {
  if (!cdp) return t.skip("Chrome not available");
  const page = await openPage("/");
  try {
    await page.eval("document.querySelectorAll('#samples .chip')[0].click()");
    assertNoRo(await page.eval(RO_STATE), "after loading a sample ticket");
    await page.eval("document.getElementById('run').click()");
    await waitFor(() => page.eval<boolean>("!document.getElementById('results').hidden"));
    const triaged = await page.eval<any>(RO_STATE);
    assertNoRo(triaged, "after triaging a ticket");
    assert.equal(triaged.buttonVisible, true, "Create Work Order button is visible on the triaged ticket");
    assert.equal(triaged.buttonLabel.trim(), "Create Work Order");

    // Re-triage: still nothing created.
    await page.eval("document.getElementById('run').click()");
    await new Promise((r) => setTimeout(r, 400));
    assertNoRo(await page.eval(RO_STATE), "after re-triaging");

    await page.eval("document.getElementById('createWorkOrder').click()");
    await waitFor(() => page.eval<boolean>("document.getElementById('repairOrder').getAttribute('data-ro-created') === 'true'"));
    const after = await page.eval<any>(`(() => ({
      state: ${RO_STATE},
      account: document.getElementById('roAccount').textContent,
      equip: document.getElementById('roEquip').textContent,
      complaint: document.getElementById('roComplaint').textContent,
      stages: Array.from(document.querySelectorAll('#roStages li')).map(li => li.textContent),
      current: (document.querySelector('#roStages li.current') || {}).textContent,
      warranty: document.getElementById('roWarranty').textContent,
      lines: document.querySelectorAll('#roLines tbody tr').length,
      text: document.getElementById('repairOrder').innerText
    }))()`);
    assert.equal(after.state.created, "true");
    assert.equal(after.state.visible, true);
    assert.match(after.state.roNumber, /^RO-\d{6}$/);
    assert.equal(after.account, "Red Cedar Contracting");
    assert.match(after.equip, /SS-214/);
    assert.ok(after.complaint.length > 10);
    assert.deepEqual(after.stages, ["Intake", "Estimate", "Customer Approval", "Scheduled", "Invoiced"]);
    assert.equal(after.current, "Intake");
    assert.match(after.warranty, /Warranty flag/);
    assert.ok(after.lines >= 2);
    assert.doesNotMatch(after.text, /\$/);

    await page.eval("document.getElementById('roAdvance').click()");
    assert.equal(await page.eval<string>("document.querySelector('#roStages li.current').textContent"), "Estimate");

    // Loading another sample clears the RO and does not create a new one.
    await page.eval("document.querySelectorAll('#samples .chip')[3].click()");
    assertNoRo(await page.eval(RO_STATE), "after loading another ticket");
  } finally { await page.close(); }
});

test("browser: (a) ?account= deep link from the Territory Map never creates an RO on load or triage; (b) click creates it with the linked account", async (t) => {
  if (!cdp) return t.skip("Chrome not available");
  const page = await openPage(DEEP_LINK, 390, 844);
  try {
    const banner = await page.eval<any>("({ hidden: document.getElementById('accountBanner').hidden, name: document.getElementById('accountBannerName').textContent, loaded: document.getElementById('text').value.length })");
    assert.equal(banner.hidden, false);
    assert.equal(banner.name, "Heartland Earthworks");
    assert.ok(banner.loaded > 0, "deep link pre-loads the first open ticket");
    assertNoRo(await page.eval(RO_STATE), "after opening the ?account= deep link");

    await page.eval("document.querySelectorAll('#samples .chip')[1].click()");
    assertNoRo(await page.eval(RO_STATE), "after loading another account ticket");

    await triageFirstSample(page);
    const triaged = await page.eval<any>(RO_STATE);
    assertNoRo(triaged, "after triaging a deep-linked account ticket");
    assert.equal(triaged.buttonVisible, true);

    await page.eval("document.getElementById('createWorkOrder').click()");
    await waitFor(() => page.eval<boolean>("document.getElementById('repairOrder').getAttribute('data-ro-created') === 'true'"));
    const ro = await page.eval<any>("({ account: document.getElementById('roAccount').textContent, source: document.getElementById('roSource').textContent, overflow: document.documentElement.scrollWidth > window.innerWidth })");
    assert.equal(ro.account, "Heartland Earthworks");
    assert.equal(ro.source, "Territory Map account link");
    assert.equal(ro.overflow, false, "mobile layout must not scroll horizontally");
  } finally { await page.close(); }
});

test("browser: no script errors and preserved back link, analytics beacon", async (t) => {
  if (!cdp) return t.skip("Chrome not available");
  const page = await openPage("/");
  try {
    await triageFirstSample(page);
    await page.eval("document.getElementById('createWorkOrder').click()");
    const info = await page.eval<any>("({ back: document.querySelector('a.home-link').textContent, beacon: !!document.querySelector(\"script[data-cf-beacon*='53a13737f1c449678388060961bcebe1']\") })");
    assert.equal(info.back.trim(), "← jmottram-ai.com");
    assert.equal(info.beacon, true);
    assert.deepEqual(cdp.errors, []);
  } finally { await page.close(); }
});
