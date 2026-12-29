// Minimal headless Chrome harness shared by the browser tests.
import { before, after } from "node:test";
import { createServer, type Server } from "node:http";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { handleRequest } from "../../src/index.ts";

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

export async function waitFor<T>(fn: () => Promise<T | undefined | null | false>, ms = 15000): Promise<T> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = await fn().catch(() => undefined);
    if (v) return v as T;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("timeout waiting for condition");
}

export function useBrowser() {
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
}

export interface Page {
  sessionId: string;
  eval<T = any>(expr: string): Promise<T>;
  close(): Promise<void>;
}

export async function openPage(path: string, width = 1280, height = 900): Promise<Page> {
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

export const hasBrowser = () => !!cdp;
export const pageErrors = () => cdp?.errors ?? [];
export const getHtml = async (path = "/") => (await handleRequest(new Request("https://triage.jmottram-ai.com" + path))).text();
export function payloadFrom(html: string, id: string): any {
  const m = html.match(new RegExp('<script type="application/json" id="' + id + '">([\\s\\S]*?)</script>'));
  if (!m) throw new Error("missing " + id);
  return JSON.parse(m[1]!);
}
