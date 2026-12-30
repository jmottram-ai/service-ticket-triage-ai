/** Display-only summary tiles. Counts come from the same items and rules as the queue summary. */
import { WO_STATUSES, openBreakdownFor, type QueueItem } from "./queue.ts";

const TILES = [
  { id: "kpiTickets", cls: "", label: "Open tickets", short: "Open tickets", filter: "opentickets" },
  { id: "kpiWorkOrders", cls: " k-wo", label: "Open work orders", short: "Work orders", filter: "openwos" },
  { id: "kpiParts", cls: " k-parts", label: "Waiting for parts", short: "Needs parts", filter: "wo:Waiting for Parts" },
  { id: "kpiApproval", cls: " k-approval", label: "Waiting for approval", short: "Needs approval", filter: "wo:Waiting for Approval" },
  { id: "kpiNoUpdate", cls: " k-noupdate", label: "No customer update", short: "No update", filter: "noupdate" },
  { id: "kpiNewTickets", cls: " k-new", label: "New Tickets", short: "New Tickets", filter: "newtickets" },
  { id: "kpiCompleteOpen", cls: " k-complete", label: "Complete, waiting to close", short: "To close", filter: "completeopen" },
];

function overdueSeed(items: QueueItem[], accountId: string | null, limit = 24): number {
  return items.filter((i) => (!accountId || i.accountId === accountId) && i.status !== "Closed" && (i.seedAgeHours || 0) >= limit).length;
}

export function summaryCounts(items: QueueItem[], accountId: string | null): number[] {
  const b = openBreakdownFor(items, accountId);
  const status = (s: string) => items.filter((i) => (!accountId || i.accountId === accountId) && i.status === "Converted to WO" && i.workOrder &&
    (WO_STATUSES.includes(i.workOrder.woStatus as any) ? i.workOrder.woStatus : "Waiting for Approval") === s).length;
  const scoped = items.filter((i) => !accountId || i.accountId === accountId);
  const newTickets = scoped.filter((i) => i.status === "New").length;
  const completeOpen = scoped.filter((i) => i.status === "Converted to WO" && !!i.workOrder && i.workOrder.woStatus === "Complete, waiting to close").length;
  return [b.tickets, b.workOrders, status("Waiting for Parts"), status("Waiting for Approval"), overdueSeed(items, accountId), newTickets, completeOpen];
}

const CODES = ["n", ...WO_STATUSES.map((_s, i) => String(i))];
const codeOf = (i: QueueItem) => i.status === "Closed" ? "c" : i.status !== "Converted to WO" ? "n" : !i.workOrder ? "w" : CODES[1 + WO_STATUSES.indexOf((WO_STATUSES.includes(i.workOrder.woStatus as any) ? i.workOrder.woStatus : "Waiting for Approval") as any)]!;

/** Runs before first paint, only for visitors with saved edits, so the tiles never show stale numbers. */
const EARLY_TILES_JS = String.raw`<script>(function(){
  try {
    var s = JSON.parse(localStorage.getItem('triage-queue-v1') || 'null');
    if (!s || typeof s !== 'object') return;
    var d = JSON.parse(document.getElementById('summary-seed').textContent), patches = s.patches || {}, n = [0, 0, 0, 0, 0];
    var W = ['Waiting for Parts', 'Waiting for Tech', 'Waiting for Approval', 'Tech Assigned', 'Tech Working on It', 'Complete, waiting to close'];
    function code(it){ if (it.status === 'Closed') return 'c'; if (it.status !== 'Converted to WO') return 'n'; if (!it.workOrder) return 'w'; var i = W.indexOf(it.workOrder.woStatus); return String(i < 0 ? 2 : i); }
    function add(c){ if (c === 'c') return; if (c === 'n') { n[0]++; return; } n[1]++; if (c === '0') n[2]++; if (c === '2') n[3]++; }
    d.items.forEach(function(r){
      var p = patches[r[0]];
      if (!p) return add(r[1]);
      if (d.account && p.accountId !== undefined && p.accountId !== d.account) return;
      var c = r[1], st = p.status || (c === 'c' ? 'Closed' : c === 'n' ? 'New' : 'Converted to WO');
      var wo = p.workOrder !== undefined ? p.workOrder : (c === 'n' || c === 'w' || c === 'c' ? null : { woStatus: W[+c] });
      add(code({ status: st, workOrder: wo }));
    });
    (Array.isArray(s.added) ? s.added : []).forEach(function(a){ if (a && (!d.account || a.accountId === d.account)) add(code(a)); });
    ['kpiTickets', 'kpiWorkOrders', 'kpiParts', 'kpiApproval'].forEach(function(k, i){ document.getElementById(k).textContent = n[i]; });
  } catch (e) {}
})();</script>`;

export function summaryTilesHtml(counts: number[], items: QueueItem[] = [], accountId: string | null = null): string {
  const seed = JSON.stringify({ account: accountId, items: items.filter((i) => !accountId || i.accountId === accountId).map((i) => [i.id, codeOf(i)]) }).replace(/</g, "\\u003c");
  return '<div class="kpis" id="summaryTiles" role="group" aria-label="Queue summary. Each category filters the list.">' + TILES.map((t, i) =>
    '<div class="kpi kpi-filter' + t.cls + '"><button type="button" class="kpi-btn" data-filter="' + t.filter + '" aria-pressed="false" title="' + t.label + '"><span class="label"><span class="label-full">' + t.label + '</span>' + (t.short !== t.label ? '<span class="label-short" aria-hidden="true">' + t.short + "</span>" : "") + '</span><span class="value" id="' + t.id + '">' + (counts[i] ?? 0) + "</span></button></div>").join("") +
    '<span class="sr-only" id="kpiFilterNote" role="status"></span></div>' +
    '<script type="application/json" id="summary-seed">' + seed + "</script>" + EARLY_TILES_JS;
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
    // Closed work orders still carry their last status; only open ones are counted above.
    var late = 0;
    allQueueItems().forEach(function(it){
      if (queueAccountId && it.accountId !== queueAccountId) return;
      if (it.status !== 'Closed' && window.__serviceAlerts && window.__serviceAlerts.overdueOf && window.__serviceAlerts.overdueOf(it)) late++;
    });
    var nu = $('kpiNoUpdate');
    if (nu && window.__serviceAlerts && nu.textContent !== String(late)) nu.textContent = String(late);
  }
  var TILE_FILTERS = ['opentickets', 'openwos', 'wo:Waiting for Parts', 'wo:Waiting for Approval', 'noupdate', 'newtickets', 'completeopen'];
  function tileLabel(f){
    var btn = document.querySelector('.kpi-btn[data-filter="' + f + '"] .label-full');
    return btn ? btn.textContent : '';
  }
  function paintNew(){
    var nw = 0, done = 0;
    allQueueItems().forEach(function(it){
      if (queueAccountId && it.accountId !== queueAccountId) return;
      if (it.status === 'New') nw++;
      if (it.status === 'Converted to WO' && it.workOrder && woStatusOf(it) === 'Complete, waiting to close') done++;
    });
    var a = $('kpiNewTickets'), b2 = $('kpiCompleteOpen');
    if (a && a.textContent !== String(nw)) a.textContent = String(nw);
    if (b2 && b2.textContent !== String(done)) b2.textContent = String(done);
    var f = $('queueStatusFilter') ? $('queueStatusFilter').value : '';
    var active = TILE_FILTERS.indexOf(f) >= 0;
    Array.prototype.forEach.call(document.querySelectorAll('.kpi-btn'), function(btn){
      btn.setAttribute('aria-pressed', btn.getAttribute('data-filter') === f ? 'true' : 'false');
    });
    var note = $('kpiFilterNote');
    if (note) {
      var text = active ? 'Showing: ' + tileLabel(f) : '';
      if (note.textContent !== text) note.textContent = text;
    }
  }
  function setFilter(f){
    var sel = $('queueStatusFilter');
    if (!sel) return;
    sel.value = f;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    paintNew();
  }
  Array.prototype.forEach.call(document.querySelectorAll('.kpi-btn'), function(btn){
    btn.addEventListener('click', function(){
      var sel = $('queueStatusFilter');
      if (!sel) return;
      var f = btn.getAttribute('data-filter');
      setFilter(sel.value === f ? 'open' : f);
      var panel = $('queuePanel');
      if (panel && !panel.classList.contains('queue-collapsed-hide')) panel.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
  });
  var summary = $('summaryTiles');
  if (summary) {
    var paintFade = function(){
      var max = summary.scrollWidth - summary.clientWidth;
      summary.classList.toggle('fade-start', summary.scrollLeft > 2);
      summary.classList.toggle('fade-end', max - summary.scrollLeft > 2);
    };
    summary.addEventListener('scroll', paintFade, { passive: true });
    window.addEventListener('resize', paintFade);
    paintFade();
  }
  if ($('queueStatusFilter')) $('queueStatusFilter').addEventListener('change', function(){ setTimeout(paintNew, 0); });
  var draw = renderQueue;
  renderQueue = function(){ draw(); paint(); paintNew(); };
  paint();
  paintNew();
})();
`;

export const SUMMARY_TILES_CSS = String.raw`
#summaryTiles{display:flex;flex-wrap:nowrap;align-items:stretch;gap:6px;position:relative}
#summaryTiles .kpi{flex:1 0 auto;min-width:0;padding:0;border-radius:999px}
#summaryTiles .kpi::before{display:none}
#summaryTiles .kpi-btn{display:flex;flex-direction:row;align-items:center;justify-content:center;gap:7px;width:100%;height:40px;min-height:40px;padding:0 12px;border-radius:999px;white-space:nowrap;line-height:1}
#summaryTiles .kpi-btn .label{font-size:12.5px;text-transform:none;letter-spacing:0;font-weight:600;color:var(--muted)}
#summaryTiles .kpi-btn .value{font-size:14px;font-weight:800;letter-spacing:0;margin:0;color:var(--text)}
#summaryTiles .kpi-btn:hover{background:var(--hover-soft)}
#summaryTiles .kpi-btn[aria-pressed="true"]{background:var(--selected)}
#summaryTiles .kpi-btn[aria-pressed="true"] .label{color:var(--text)}
#summaryTiles .kpi-btn:focus-visible{outline:2px solid var(--focus);outline-offset:-3px}
#summaryTiles .label-short{display:none}
@media(min-width:761px) and (max-width:1240px){
#summaryTiles{width:calc(100% - 24px);gap:3px}
#summaryTiles .kpi-btn{gap:4px;padding:0 6px;height:44px;min-height:44px}
#summaryTiles .kpi-btn .label{font-size:12px}
#summaryTiles .kpi-btn .value{font-size:13px}
#summaryTiles .label:has(.label-short) .label-full{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
#summaryTiles .label-short{display:inline}
}
@media(max-width:760px){
#summaryTiles{overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scroll-padding-inline:2px;overscroll-behavior-x:contain;scrollbar-width:none;-webkit-overflow-scrolling:touch;padding-right:20px}
#summaryTiles::-webkit-scrollbar{display:none}
#summaryTiles .kpi{flex:0 0 auto;scroll-snap-align:start}
#summaryTiles .kpi-btn{height:44px;min-height:44px;padding:0 13px}
#summaryTiles .kpi-btn .label{font-size:13px}
#summaryTiles.fade-end{-webkit-mask-image:linear-gradient(to right,#000 calc(100% - 24px),transparent);mask-image:linear-gradient(to right,#000 calc(100% - 24px),transparent)}
#summaryTiles.fade-start{-webkit-mask-image:linear-gradient(to right,transparent,#000 20px);mask-image:linear-gradient(to right,transparent,#000 20px)}
#summaryTiles.fade-start.fade-end{-webkit-mask-image:linear-gradient(to right,transparent,#000 20px,#000 calc(100% - 24px),transparent);mask-image:linear-gradient(to right,transparent,#000 20px,#000 calc(100% - 24px),transparent)}
}
`;
