import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { handleRequest } from "../src/index.ts";
import { WHATS_NEW, whatsNewHtml } from "../src/whats-new.ts";

// Update these two constants together with WHATS_NEW in src/whats-new.ts.
const EXPECTED_DATE = "Dec 30";
const EXPECTED_NOTES = [
  "Advancing a repair order stage now updates the work order status, and changing the status updates the stage.",
  "Simulate customer updates on a phone or banner: scheduled, on the way, parts, delay, estimate, complete, plus Approve and canned replies. Nothing is actually sent.",
  "Set a Warranty flag on a ticket or work order, filter for it, and see which open items have gone too long without a customer update.",
];

const getHtml = async (path = "/") => (await handleRequest(new Request("https://triage.jmottram-ai.com" + path))).text();

test("what's new button shows the release date and up to three plain notes", async () => {
  const html = await getHtml();
  assert.equal(WHATS_NEW.date, EXPECTED_DATE);
  assert.deepEqual(WHATS_NEW.notes, EXPECTED_NOTES);
  assert.ok(WHATS_NEW.notes.length >= 1 && WHATS_NEW.notes.length <= 3);
  assert.ok(html.includes('<button type="button" class="whats-new-btn" id="whatsNewBtn" aria-expanded="false" aria-controls="whatsNewPanel">Updated ' + EXPECTED_DATE + "</button>"));
  for (const n of WHATS_NEW.notes) {
    assert.ok(html.includes("<li>" + n + "</li>"), n);
    assert.doesNotMatch(n, /\bPR\b|#\d|\b(API|deploy|commit|merge|CSP|JSON|frontend|backend)\b/i);
  }
  assert.match(WHATS_NEW.notes.join(" "), /work order status/i);
  assert.match(WHATS_NEW.notes.join(" "), /Warranty/);
  assert.doesNotMatch(html, /__WHATS_NEW_/);
  assert.ok(whatsNewHtml({ date: "Jan 1", notes: ["<b>x</b>"] }).includes("&lt;b&gt;x&lt;/b&gt;"));
});

test("what's new panel is closed in the served page and links to the roadmap in the same tab", async () => {
  for (const path of ["/", "/?account=lone-star-pipeline"]) {
    const html = await getHtml(path);
    assert.match(html, /id="whatsNewPanel"[^>]* hidden>/);
    assert.match(html, /<a class="whats-new-history" id="whatsNewHistory" href="https:\/\/jmottram-ai\.com\/#roadmap">See full history<\/a>/);
    assert.ok(html.indexOf('id="whatsNew"') > html.indexOf('<a class="home-link site-emblem-link"'));
  }
});

test("the banner is gone and the work order line sits beside the Create Work Order button", async () => {
  const html = await getHtml();
  assert.doesNotMatch(html, /roCue|ro-cue|Simulated Repair Order view/);
  assert.match(html, /<button type="button" class="ro-create" id="createWorkOrder" aria-describedby="createWorkOrderNote">Create Work Order<\/button><span class="ro-create-note" id="createWorkOrderNote">A work order is never created automatically\.<\/span>/);
});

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
  const dir = mkdtempSync(join(tmpdir(), "wn-chrome-"));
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
  server.closeAllConnections();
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

test("nothing is hidden while waiting for the page script", async () => {
  const html = await getHtml();
  const css = html.match(/<style>([\s\S]*?)<\/style>/)![1];
  assert.match(css, /#queueList:empty\{min-height:640px\}/, "queue space is held until it renders");
  assert.doesNotMatch(css, /visibility:\s*hidden/);
  assert.doesNotMatch(css, /:empty[^}]*\{[^}]*(display:\s*none|opacity:\s*0)/);
  assert.match(html, /<section id="queuePanel" class="queue-panel" aria-label="Service queue">/);
  assert.match(html, /<main>/);
  assert.match(html, /id="queueSummary">\d+ open · /);
});

const KEYS: Record<string, [number, string]> = { Enter: [13, "\r"], " ": [32, " "], Escape: [27, ""], Tab: [9, ""] };
async function press(page: Page, key: string) {
  const [code, text] = KEYS[key];
  const base = { key, code: key === " " ? "Space" : key, windowsVirtualKeyCode: code };
  await cdp!.send("Input.dispatchKeyEvent", text ? { type: "keyDown", text, ...base } : { type: "rawKeyDown", ...base }, page.sessionId);
  await cdp!.send("Input.dispatchKeyEvent", { type: "keyUp", ...base }, page.sessionId);
}
const STATE = "({ open: !document.getElementById('whatsNewPanel').hidden, expanded: document.getElementById('whatsNewBtn').getAttribute('aria-expanded'), focus: document.activeElement.id })";

test("browser: what's new opens by Enter or Space and Escape closes it and returns focus", async (t) => {
  if (!cdp) return t.skip("Chrome not available");
  const page = await openPage("/");
  try {
    await cdp!.send("Emulation.setFocusEmulationEnabled", { enabled: true }, page.sessionId);
    let s = await page.eval(STATE);
    assert.deepEqual([s.open, s.expanded], [false, "false"]);
    for (const key of ["Enter", " "]) {
      await page.eval("document.getElementById('whatsNewBtn').focus()");
      await press(page, key);
      s = await page.eval(STATE);
      assert.deepEqual([s.open, s.expanded], [true, "true"], key);
      await press(page, "Tab");
      assert.equal((await page.eval(STATE)).focus, "whatsNewHistory");
      await press(page, "Escape");
      assert.deepEqual(await page.eval(STATE), { open: false, expanded: "false", focus: "whatsNewBtn" });
    }
  } finally { await page.close(); }
});

test("browser: a second press or an outside click closes the panel without moving focus", async (t) => {
  if (!cdp) return t.skip("Chrome not available");
  const page = await openPage("/");
  try {
    await page.eval("var b = document.getElementById('whatsNewBtn'); b.click(); b.click();");
    assert.equal((await page.eval(STATE)).open, false);
    await page.eval("document.getElementById('whatsNewBtn').click(); document.querySelector('.whats-new-list').click();");
    assert.equal((await page.eval(STATE)).open, true, "inside click keeps it open");
    await page.eval("document.getElementById('text').focus({ preventScroll: true }); document.getElementById('whatsNewBtn').click(); document.getElementById('text').click();");
    assert.deepEqual(await page.eval(STATE), { open: false, expanded: "false", focus: "text" });
  } finally { await page.close(); }
});

test("browser: on phones the button is 44px tall and the open panel fits below the fixed bar", async (t) => {
  if (!cdp) return t.skip("Chrome not available");
  for (const w of [320, 390]) {
    const page = await openPage("/", w, 700);
    try {
      const r = await page.eval("(() => { const b = document.getElementById('whatsNewBtn'); b.click(); const p = document.getElementById('whatsNewPanel').getBoundingClientRect(); return { h: b.getBoundingClientRect().height, l: p.left, r: p.right, t: p.top, b: p.bottom, vw: innerWidth, vh: innerHeight, sw: document.documentElement.scrollWidth }; })()");
      assert.ok(r.h >= 44);
      assert.ok(r.l >= 0 && r.r <= r.vw && r.t >= 60 && r.b <= r.vh && r.sw <= r.vw, JSON.stringify(r));
    } finally { await page.close(); }
  }
});

test("browser: three notes fit at 320x640 even below the handoff banner", async (t) => {
  if (!cdp) return t.skip("Chrome not available");
  const page = await openPage("/?account=lone-star-pipeline&from=inventory", 320, 640);
  try {
    const r = await page.eval("(() => { document.getElementById('whatsNewBtn').click(); const p = document.getElementById('whatsNewPanel').getBoundingClientRect(); return p.top >= 60 && p.bottom <= innerHeight && p.left >= 0 && p.right <= innerWidth; })()");
    assert.equal(r, true);
  } finally { await page.close(); }
});

test("browser: the served queue summary matches what the script renders", async (t) => {
  if (!cdp) return t.skip("Chrome not available");
  const served = (await getHtml()).match(/id="queueSummary">([^<]*)</)![1];
  const page = await openPage("/");
  try { assert.equal(await page.eval("document.getElementById('queueSummary').textContent"), served); } finally { await page.close(); }
});

test("browser: with scripts blocked the queue panel and form stay visible", async (t) => {
  if (!cdp) return t.skip("Chrome not available");
  for (const width of [390, 1440]) {
    const { targetId } = await cdp!.send("Target.createTarget", { url: "about:blank" });
    try {
      const { sessionId } = await cdp!.send("Target.attachToTarget", { targetId, flatten: true });
      await cdp!.send("Emulation.setScriptExecutionDisabled", { value: true }, sessionId);
      await cdp!.send("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: width < 600 }, sessionId);
      await cdp!.send("Page.navigate", { url: base + "/" }, sessionId);
      const seen = await waitFor(async () => {
        const r = await cdp!.send("Runtime.evaluate", { returnByValue: true, expression: "document.readyState === 'complete' && !!document.getElementById('run') && { rows: document.getElementById('queueList').children.length, list: document.getElementById('queueList').offsetHeight, shown: ['queuePanel','queueTitle','queueSummary','queueStatusFilter','queueNote','text','run'].filter(id => document.getElementById(id).checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && document.getElementById(id).offsetHeight > 0).length }" }, sessionId);
        return r.result.value;
      });
      assert.deepEqual(seen, { rows: 0, list: 640, shown: 7 });
    } finally { await cdp!.send("Target.closeTarget", { targetId }); }
  }
});
