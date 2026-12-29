/** Display-only summary tiles. Counts come from the same items and rules as the queue summary. */
import { WO_STATUSES, openBreakdownFor, type QueueItem } from "./queue.ts";

const TILES = [
  { id: "kpiTickets", cls: "", label: "Open tickets" },
  { id: "kpiWorkOrders", cls: " k-wo", label: "Open work orders" },
  { id: "kpiParts", cls: " k-parts", label: "Waiting for parts" },
  { id: "kpiApproval", cls: " k-approval", label: "Waiting for approval" },
];

export function summaryCounts(items: QueueItem[], accountId: string | null): number[] {
  const b = openBreakdownFor(items, accountId);
  const status = (s: string) => items.filter((i) => (!accountId || i.accountId === accountId) && i.status === "Converted to WO" && i.workOrder &&
    (WO_STATUSES.includes(i.workOrder.woStatus as any) ? i.workOrder.woStatus : "Waiting for Approval") === s).length;
  return [b.tickets, b.workOrders, status("Waiting for Parts"), status("Waiting for Approval")];
}

export function summaryTilesHtml(counts: number[]): string {
  return '<dl class="kpis" id="summaryTiles" aria-label="Queue summary">' + TILES.map((t, i) =>
    '<div class="kpi' + t.cls + '"><dt class="label">' + t.label + '</dt><dd class="value" id="' + t.id + '">' + counts[i] + "</dd></div>").join("") + "</dl>";
}

/** Runs inside the page's main closure, after every other renderQueue wrapper. */
export const SUMMARY_TILES_JS = String.raw`(function(){
  function paint(){
    var b = breakdownFor(queueAccountId), n = {};
    allQueueItems().forEach(function(it){
      if ((queueAccountId && it.accountId !== queueAccountId) || !isWorkOrderItem(it)) return;
      var s = woStatusOf(it); n[s] = (n[s] || 0) + 1;
    });
    var v = { kpiTickets: b.tickets, kpiWorkOrders: b.workOrders, kpiParts: n['Waiting for Parts'] || 0, kpiApproval: n['Waiting for Approval'] || 0 };
    Object.keys(v).forEach(function(k){ var el = $(k); if (el && el.textContent !== String(v[k])) el.textContent = v[k]; });
  }
  var draw = renderQueue;
  renderQueue = function(){ draw(); paint(); };
  paint();
})();
`;
