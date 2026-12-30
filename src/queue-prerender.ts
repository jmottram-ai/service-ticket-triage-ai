/**
 * Serves a customer's open queue rows in the HTML, so the list has its real height before the
 * page script runs. The page script then replaces these rows with identical, live ones.
 */
import { crmLinkHtml } from "./crm-link.ts";
import { WO_STATUSES, mapAccountUrl, type QueueItem } from "./queue.ts";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ORDER: Record<string, number> = { New: 0, Triaged: 1, "Converted to WO": 2 };
const CLS: Record<string, string> = { New: "q-new", Triaged: "q-triaged", "Waiting for Parts": "q-wo-parts", "Waiting for Tech": "q-wo-tech", "Waiting for Approval": "q-wo-approval", "Tech Assigned": "q-wo-assigned", "Tech Working on It": "q-wo-working", "Complete, waiting to close": "q-wo-complete" };

export function prerenderRows(items: QueueItem[]): string {
  const open = items.filter((i) => i.status !== "Closed").sort((a, b) => ORDER[a.status]! - ORDER[b.status]!);
  const first = open[0]?.id;
  return open.map((it) => {
    const wo = it.status === "Converted to WO" ? it.workOrder : null;
    const st = wo ? (WO_STATUSES.includes(wo.woStatus as any) ? wo.woStatus! : "Waiting for Approval") : it.status;
    return '<li class="queue-row' + (it.id === first ? " on" : "") + '" data-queue-id="' + esc(it.id) + '" data-status="' + it.status + '" data-account="' + esc(it.accountId || "") + '">' +
      '<div><button type="button" class="queue-open">' + esc(it.title) + '</button><div class="queue-sub"><span>' + esc(it.accountName) + "</span>" +
      '<a href="' + mapAccountUrl(it.accountId) + '" class="queue-map-link">View account on map</a>' + crmLinkHtml(it.accountId) +
      (wo ? "<span>" + esc(wo.roNumber + " · " + wo.stages[wo.stageIndex]) + "</span>" : "") + "</div></div>" +
      '<div class="queue-side"><span class="queue-kind">' + (wo ? "Work order" : "Ticket") + '</span><span class="q-status ' + CLS[st] + '">' + st + "</span>" +
      (it.warranty ? '<span class="q-status q-warranty">Warranty</span>' : "") +
      ((it.seedAgeHours || 0) >= 24 ? '<span class="q-noupdate">No customer update in ' + it.seedAgeHours + ' hours<button type="button" class="small">Send update</button></span>' : "") +
      '<button type="button" class="small queue-close">Close</button></div></li>';
  }).join("");
}

/** Runs before first paint of the list: applies saved closures and additions so the height is right. */
export const EARLY_QUEUE_JS = String.raw`<script>(function(){
  try {
    var s = JSON.parse(localStorage.getItem('triage-queue-v1') || 'null');
    var list = document.getElementById('queueList');
    if (!s || !list.firstElementChild) return;
    var tpl = list.firstElementChild.cloneNode(true), id = tpl.getAttribute('data-account'), patches = s.patches || {};
    tpl.className = 'queue-row';
    Array.prototype.slice.call(list.children).forEach(function(li){ var p = patches[li.getAttribute('data-queue-id')]; if (p && p.status === 'Closed') li.remove(); });
    (Array.isArray(s.added) ? s.added : []).forEach(function(a){
      if (!a || a.accountId !== id || a.status === 'Closed') return;
      var li = tpl.cloneNode(true), t = String(a.title || a.text || 'Ticket').split('\n')[0];
      li.querySelector('.queue-open').textContent = t.length > 70 ? t.slice(0, 67) + '...' : t;
      list.appendChild(li);
    });
    var rows = list.children, wos = 0;
    for (var i = 0; i < rows.length; i++) { var p = patches[rows[i].getAttribute('data-queue-id')]; if (((p && p.status) || rows[i].getAttribute('data-status')) === 'Converted to WO') wos++; }
    var n = rows.length, k = n - wos, label = n + ' open · ' + k + ' ticket' + (k === 1 ? '' : 's') + ' · ' + wos + ' work order' + (wos === 1 ? '' : 's');
    document.getElementById('accountBannerMeta').textContent = label;
    document.getElementById('queueSummary').textContent = label + ' for this account · showing ' + n;
    if (!n) list.style.minHeight = '120px';
  } catch (e) {}
})();</script>`;
