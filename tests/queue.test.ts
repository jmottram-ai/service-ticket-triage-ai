import { test } from "node:test";
import assert from "node:assert/strict";

import { MAP_ACCOUNTS, NEW_WO_STATUS, WO_CLOSED_STATUS, WO_STATUSES, buildSeedQueue, mapAccountUrl, openBreakdownFor, splitOpenCount } from "../src/queue.ts";
import { handleRequest } from "../src/index.ts";
import { parseAccountQuery } from "../src/account-context.ts";

function payloadFrom(html: string, id: string): any {
  const m = html.match(new RegExp('<script type="application/json" id="' + id + '">([\\s\\S]*?)</script>'));
  assert.ok(m, "missing " + id);
  return JSON.parse(m![1]!);
}

test("every map account's seeded queue backs its open count: open = tickets + work orders", () => {
  const items = buildSeedQueue();
  assert.equal(MAP_ACCOUNTS.length, 26);
  for (const account of MAP_ACCOUNTS) {
    const b = openBreakdownFor(items, account.id);
    assert.equal(b.open, account.openCount, account.id);
    assert.equal(b.tickets + b.workOrders, account.openCount, account.id);
    if (account.openCount >= 2) {
      assert.ok(b.tickets >= 1 && b.workOrders >= 1, account.id + " should mix tickets and work orders");
    }
    const split = splitOpenCount(account.openCount);
    assert.deepEqual({ tickets: b.tickets, workOrders: b.workOrders }, { tickets: split.tickets, workOrders: split.workOrders });
  }
  const lone = openBreakdownFor(items, "lone-star-pipeline");
  assert.deepEqual(lone, { open: 12, tickets: 8, workOrders: 4 });
});

test("seeded queue is deterministic, uses all four statuses, and seeded WOs carry the 3 Cs", () => {
  const a = buildSeedQueue();
  const b = buildSeedQueue();
  assert.deepEqual(a, b);
  const statuses = new Set(a.map((i) => i.status));
  for (const s of ["New", "Triaged", "Converted to WO", "Closed"]) assert.ok(statuses.has(s as any), s);
  for (const item of a.filter((i) => i.status === "Converted to WO")) {
    assert.ok(item.workOrder, item.id);
    assert.match(item.workOrder!.roNumber, /^RO-\d{6}$/);
    assert.ok(item.workOrder!.complaint.length > 5);
    assert.ok(item.workOrder!.cause.length > 5);
    assert.ok(item.workOrder!.correction.length > 5);
    assert.notEqual(item.workOrder!.stages[item.workOrder!.stageIndex], "Invoiced");
  }
  for (const item of a.filter((i) => i.status !== "Converted to WO")) assert.equal(item.workOrder, null);
  assert.doesNotMatch(JSON.stringify(a), /Brooks|Jacksonville|HVAC|MEP|building[- ]solutions/i);
});

test("GET /?account= embeds the queue seed and the account payload matches the repository count", async () => {
  for (const account of MAP_ACCOUNTS) {
    const res = await handleRequest(new Request("https://example.test/?account=" + account.id + "&openTickets=1"));
    const html = await res.text();
    const seed = payloadFrom(html, "queue-seed");
    const open = seed.items.filter((i: any) => i.accountId === account.id && i.status !== "Closed");
    assert.equal(open.length, account.openCount, account.id);
    const link = payloadFrom(html, "account-deep-link");
    assert.equal(link.openTickets, account.openCount, account.id);
    const parsed = parseAccountQuery(new URLSearchParams("account=" + account.id));
    assert.equal(parsed!.tickets.length, account.openCount);
  }
});

test("queue UI has persistence, reset, statuses, and links back to the map account", async () => {
  const res = await handleRequest(new Request("https://example.test/?account=lone-star-pipeline"));
  const html = await res.text();
  assert.match(html, /id="queuePanel"/);
  assert.match(html, /id="resetDemoData">Reset demo data</);
  assert.match(html, /localStorage\.getItem\(QUEUE_KEY\)/);
  assert.match(html, /localStorage\.setItem\(QUEUE_KEY/);
  assert.match(html, /localStorage\.removeItem\(QUEUE_KEY\)/);
  assert.match(html, /View account on map/);
  assert.match(html, /mapUrlFor\(link\.accountId\)/);
  assert.match(html, /<a class="home-link site-emblem-link" href="https:\/\/jmottram-ai.com" title=/);
  assert.match(html, /53a13737f1c449678388060961bcebe1/);
  assert.match(res.headers.get("content-security-policy") ?? "", /default-src 'none'/);
  assert.equal(mapAccountUrl("lone-star-pipeline"), "https://map.jmottram-ai.com/?account=lone-star-pipeline");
  // Only the explicit click handler converts a ticket.
  const clicks = html.match(/clickCreateWorkOrder/g) ?? [];
  assert.equal(clicks.length, 2); // reducer definition + the Create Work Order click handler
});

test("work order statuses come only from the approved list (closed work orders: Completed)", () => {
  const approved = ["Waiting for Parts", "Waiting for Tech", "Waiting for Approval", "Tech Assigned", "Tech Working on It", "Complete, waiting to close"];
  assert.deepEqual([...WO_STATUSES], approved);
  assert.equal(WO_CLOSED_STATUS, "Completed");
  assert.equal(NEW_WO_STATUS, "Waiting for Approval");
  const items = buildSeedQueue();
  const wos = items.filter((i) => i.workOrder);
  assert.ok(wos.length > 0);
  const seen = new Set<string>();
  for (const item of wos) {
    assert.equal(item.status, "Converted to WO", item.id);
    const s = item.workOrder!.woStatus as string;
    assert.ok(approved.includes(s), item.id + " has unapproved WO status " + s);
    seen.add(s);
  }
  for (const s of approved.filter((s) => s !== "Complete, waiting to close")) assert.ok(seen.has(s), "seed uses " + s);
  for (const item of items.filter((i) => !i.workOrder)) assert.equal(item.workOrder, null);
  // Counts unchanged: Lone Star still 12 open = 8 tickets + 4 work orders.
  assert.deepEqual(openBreakdownFor(items, "lone-star-pipeline"), { open: 12, tickets: 8, workOrders: 4 });
  for (const account of MAP_ACCOUNTS) {
    const b = openBreakdownFor(items, account.id);
    assert.deepEqual(b, splitOpenCount(account.openCount), account.id);
  }
});

test("queue UI shows WO status badges, a WO status filter, and starts new work orders at Waiting for Approval", async () => {
  const res = await handleRequest(new Request("https://example.test/?account=lone-star-pipeline"));
  const html = await res.text();
  const seed = payloadFrom(html, "queue-seed");
  const lone = seed.items.filter((i: any) => i.accountId === "lone-star-pipeline" && i.workOrder);
  assert.equal(lone.length, 4);
  for (const i of lone) assert.ok(WO_STATUSES.includes(i.workOrder.woStatus), i.workOrder.woStatus);
  assert.match(html, /st\.textContent = woStatusOf\(it\)/);
  assert.match(html, /id="roWoStatus"/);
  for (const s of [...WO_STATUSES, WO_CLOSED_STATUS]) assert.ok(html.includes('<option value="wo:' + s + '">WO · ' + s + "</option>"), s);
  assert.match(html, /woStatus: NEW_WO_STATUS/);
  assert.match(html, /woStatus: WO_CLOSED_STATUS/);
  // Hard rule unchanged: only the explicit click creates a work order.
  assert.equal((html.match(/clickCreateWorkOrder/g) ?? []).length, 2);
});
