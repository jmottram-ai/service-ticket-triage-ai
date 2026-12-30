/**
 * Per-customer repair order history: past, completed, synthetic repair orders.
 *
 * History is its own read-only dataset. It is never added to the service queue, never saved
 * to localStorage, and never counted as open work. Each customer's records come only from
 * that customer's account id, so they are identical on every load.
 * Quantities only: no prices, rates, costs or totals.
 */

import { hashAccountId, jsonForHtmlScript } from "./account-context.ts";
import { MAP_ACCOUNTS, WO_CLOSED_STATUS } from "./queue.ts";
import { RO_STAGES, type RepairOrder, type RoLine } from "./repair-order.ts";

/** Same fixed "today" the Field Sales demo uses. Every past repair order is dated before it. */
export const DEMO_TODAY = "2026-12-28";
export const RO_HISTORY_SCRIPT_ID = "ro-history-data";

export interface PastRepairOrder extends RepairOrder {
  accountId: string;
  /** ISO date the repair order was completed. */
  completedOn: string;
  dateLabel: string;
  unit: string;
  woStatus: typeof WO_CLOSED_STATUS;
}

interface Job {
  type: string;
  prefix: string;
  warranty: boolean;
  priority: string;
  category: string;
  hours: [number, number];
  complaint: string;
  cause: string;
  correction: string;
  labor: string;
  parts: [string, string, number][];
}

const JOBS: Job[] = [
  { type: "Excavator", prefix: "EX", warranty: false, priority: "P2", category: "Emergency Breakdown", hours: [3200, 7800],
    complaint: "Bucket drifts open and curls slowly under load.",
    cause: "Bucket cylinder piston seal worn through.",
    correction: "Resealed the bucket cylinder, topped off hydraulic oil and tested under load.",
    labor: "Field repair, bucket cylinder", parts: [["SK-7781", "Hydraulic cylinder seal kit", 1], ["HOC-0032", "Hydraulic oil, ISO 46 (5 gal)", 2]] },
  { type: "Wheel loader", prefix: "WL", warranty: false, priority: "P3", category: "Preventive Maintenance", hours: [2400, 6500],
    complaint: "Due for 500-hour preventive maintenance.",
    cause: "Scheduled service interval reached.",
    correction: "Changed engine oil and filters, greased all pins and inspected brakes.",
    labor: "500-hour preventive maintenance", parts: [["PMK-500", "500-hour PM kit (adds hydraulic & air filters)", 1]] },
  { type: "Skid steer", prefix: "SS", warranty: true, priority: "P2", category: "Warranty", hours: [300, 1400],
    complaint: "Auxiliary hydraulics cut out intermittently.",
    cause: "Loose pin in the auxiliary control connector.",
    correction: "Replaced the connector pin and confirmed steady auxiliary flow.",
    labor: "Warranty diagnosis and repair", parts: [["CON-2210", "Control connector pin kit", 1]] },
  { type: "Generator", prefix: "GEN", warranty: false, priority: "P2", category: "Emergency Breakdown", hours: [1800, 5200],
    complaint: "Cranks slowly and would not start on the morning check.",
    cause: "Starting battery failed a load test.",
    correction: "Replaced the battery, cleaned the terminals and ran a test start.",
    labor: "Field repair, starting system", parts: [["BAT-12-880", "Starting battery, 12V", 1]] },
  { type: "Wheel loader", prefix: "WL", warranty: false, priority: "P1", category: "Emergency Breakdown", hours: [4500, 9000],
    complaint: "Coolant puddle under the machine and a high temperature warning.",
    cause: "Radiator core cracked at the lower tank seam.",
    correction: "Replaced the radiator, refilled coolant and pressure tested the system.",
    labor: "Shop repair, cooling system", parts: [["RAD-6100", "Radiator assembly", 1], ["CLT-5050", "Extended-life coolant (1 gal)", 6]] },
  { type: "Excavator", prefix: "EX", warranty: true, priority: "P2", category: "Warranty", hours: [400, 1600],
    complaint: "Oil weeping from the left travel motor.",
    cause: "Travel motor face seal seated incorrectly at assembly.",
    correction: "Replaced the face seal and gaskets and rechecked for leaks.",
    labor: "Warranty repair, travel motor", parts: [["FD-GSK-3310", "Final drive seal & gasket kit", 1]] },
  { type: "Skid steer", prefix: "SS", warranty: false, priority: "P1", category: "Emergency Breakdown", hours: [2600, 5400],
    complaint: "Hydraulic hose burst on the lift arm.",
    cause: "Hose rubbed through where it crossed the lift arm.",
    correction: "Replaced both lift hoses, added a guard sleeve and refilled oil.",
    labor: "Field repair, lift hydraulics", parts: [["HH-2208", "Hydraulic hose assembly", 2], ["HOC-0032", "Hydraulic oil, ISO 46 (5 gal)", 2]] },
  { type: "Generator", prefix: "GEN", warranty: true, priority: "P3", category: "Warranty", hours: [150, 900],
    complaint: "Controller shows a low charging voltage alarm.",
    cause: "Voltage regulator inside the charging alternator failed.",
    correction: "Replaced the charging alternator and verified output at 14.1 volts.",
    labor: "Warranty repair, charging system", parts: [["ALT-150-12", "Battery charging alternator, 12V", 1]] },
  { type: "Excavator", prefix: "EX", warranty: false, priority: "P3", category: "Preventive Maintenance", hours: [1500, 6000],
    complaint: "Due for 250-hour service before the next job.",
    cause: "Scheduled service interval reached.",
    correction: "Changed engine oil and fuel filters and adjusted track tension.",
    labor: "250-hour preventive maintenance", parts: [["PMK-250", "250-hour PM kit (engine oil & fuel filters)", 1]] },
  { type: "Wheel loader", prefix: "WL", warranty: true, priority: "P2", category: "Warranty", hours: [500, 1700],
    complaint: "Transmission warning light comes on during shifts.",
    cause: "Chafed wire in the transmission harness branch.",
    correction: "Repaired the harness, rerouted it with new clips and cleared the fault.",
    labor: "Warranty diagnosis and repair", parts: [["HRN-RPR-112", "Harness repair kit", 1], ["CLP-0418", "Harness retaining clip", 4]] },
  { type: "Generator", prefix: "GEN", warranty: false, priority: "P3", category: "Preventive Maintenance", hours: [2000, 4800],
    complaint: "Squeal from the engine bay at startup.",
    cause: "Alternator drive belt glazed and stretched.",
    correction: "Replaced and tensioned the belt and completed the 250-hour service.",
    labor: "Preventive maintenance and belt service", parts: [["BLT-6PK-1180", "Alternator drive belt", 1], ["PMK-250", "250-hour PM kit (engine oil & fuel filters)", 1]] },
  { type: "Excavator", prefix: "EX", warranty: false, priority: "P1", category: "Emergency Breakdown", hours: [7000, 11000],
    complaint: "Right track has no drive and the machine turns in place.",
    cause: "Right travel motor failed internally.",
    correction: "Replaced the travel motor, flushed the circuit and road tested.",
    labor: "Shop repair, travel motor", parts: [["FD-MTR-3305", "Final drive travel motor", 1], ["HOC-0032", "Hydraulic oil, ISO 46 (5 gal)", 3]] },
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY = 86400000;
const HOLIDAYS = ["05-25", "07-03", "09-07", "11-26", "11-27", "12-24", "12-25"];

/** Small seeded generator (mulberry32). */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Newest first. Unknown account ids have no history. */
export function repairHistoryFor(accountId: string | null | undefined): PastRepairOrder[] {
  const accountIndex = MAP_ACCOUNTS.findIndex((a) => a.id === accountId);
  if (accountIndex < 0) return [];
  const account = MAP_ACCOUNTS[accountIndex]!;
  const next = rng(hashAccountId("history:" + account.id));
  const between = (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1));
  const count = between(3, 4);
  const order = JOBS.map((job) => ({ job, k: next() })).sort((x, y) => x.k - y.k).map((x) => x.job);
  // One covered warranty repair per customer, the rest customer-pay.
  const picked = order.filter((j) => !j.warranty).slice(0, count - 1);
  picked.splice(between(0, count - 1), 0, order.find((j) => j.warranty)!);

  const today = Date.parse(DEMO_TODAY + "T12:00:00Z");
  let daysAgo = between(6, 24);
  return picked.map((job) => {
    let when = new Date(today - daysAgo * DAY);
    const dow = when.getUTCDay();
    if (dow === 0 || dow === 6) when = new Date(when.getTime() - (dow === 0 ? 2 : 1) * DAY);
    // Skip the days around major holidays.
    while (HOLIDAYS.includes(when.toISOString().slice(5, 10)) || [0, 6].includes(when.getUTCDay())) when = new Date(when.getTime() - DAY);
    const ago = Math.round((today - when.getTime()) / DAY);
    daysAgo += between(28, 75);
    // Numbers rise with time and stay unique: one slot per customer per day.
    const roNumber = "RO-" + String(90000 - ago * 100 + accountIndex);
    const unit = job.type + " " + job.prefix + "-" + between(100, 899);
    const hours = between(job.hours[0], job.hours[1]);
    const lines: RoLine[] = [
      { type: "Labor", description: job.labor, qty: "1 job" },
      ...job.parts.map(([pn, d, q]): RoLine => ({ type: "Parts", description: pn + " · " + d, qty: String(q) })),
    ];
    return {
      accountId: account.id,
      roNumber,
      completedOn: when.toISOString().slice(0, 10),
      dateLabel: MONTHS[when.getUTCMonth()] + " " + when.getUTCDate() + ", " + when.getUTCFullYear(),
      unit,
      accountName: account.name,
      equipment: unit + " · " + hours.toLocaleString("en-US") + " hrs",
      complaint: job.complaint,
      complaintSource: "demo-summary",
      cause: job.cause,
      correction: job.correction,
      priority: job.priority,
      category: job.category,
      warranty: { flagged: job.warranty, label: job.warranty ? "Warranty: covered" : "Warranty: not covered" },
      stageIndex: RO_STAGES.length - 1,
      stages: RO_STAGES.slice(),
      lines,
      woStatus: WO_CLOSED_STATUS,
      simulated: true,
    };
  });
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const SORTED = MAP_ACCOUNTS.slice().sort((a, b) => a.name.localeCompare(b.name, "en"));
export function historyRowHtml(ro: PastRepairOrder): string {
  const c = (k: string, v: string) => "<div><dt>" + k + "</dt><dd>" + esc(v) + "</dd></div>";
  return (
    '<li class="hist-row" data-history-ro="' + ro.roNumber + '">' +
    '<div class="hist-top"><span class="hist-no">' + ro.roNumber + '</span><span class="hist-date">' + ro.dateLabel + "</span>" +
    '<span class="hist-unit">' + esc(ro.unit) + "</span>" +
    '<span class="hist-tags"><span class="q-status ' + (ro.warranty.flagged ? "hist-w-on" : "hist-w-off") + '">' + ro.warranty.label + "</span>" +
    '<span class="q-status q-wo-done">' + ro.woStatus + "</span></span></div>" +
    '<dl class="hist-cs">' + c("Complaint", ro.complaint) + c("Cause", ro.cause) + c("Correction", ro.correction) + "</dl>" +
    '<div class="hist-actions"><button type="button" class="hist-open" data-open-history="' + ro.roNumber + '" aria-expanded="false" aria-label="View repair order ' + ro.roNumber + '">View repair order</button></div>' +
    "</li>"
  );
}

export const historySummary = (n: number) => n + " completed repair order" + (n === 1 ? "" : "s") + " · read-only · not part of the open queue";

export const HISTORY_PROMPT = "Choose a customer in the filter above to see their past repair orders.";
export const HISTORY_NONE = "There is no repair order history for this account.";
export const historyTitle = (name: string | null) => "Repair order history" + (name ? " · " + name : "");

/** Server-rendered so the section holds its final size before any script runs. */
export function historyHtml(accountId: string | null): string {
  const list = repairHistoryFor(accountId);
  return (
    '<section id="roHistory" class="hist-panel" aria-labelledby="historyTitle" data-account="' + (list.length ? accountId : "") + '">' +
    '<div class="hist-head"><div><h2 id="historyTitle">' + esc(historyTitle(list.length ? list[0]!.accountName : null)) + "</h2>" +
    '<div class="muted" id="historySummary">' + (list.length ? historySummary(list.length) : accountId ? HISTORY_NONE : HISTORY_PROMPT) + "</div></div>" + '<button type="button" class="hist-choose" id="historyChoose"' + (accountId ? " hidden" : "") + ">Choose a customer</button></div>" +
    '<ul class="hist-list" id="historyList">' + list.map(historyRowHtml).join("") + "</ul>" +
    '<div class="hist-detail" id="historyDetail" role="region" aria-labelledby="historyDetailTitle" hidden>' +
    '<div class="hist-detail-bar"><h3 id="historyDetailTitle" tabindex="-1">Past repair order</h3>' +
    '<button type="button" class="hist-close" id="historyClose">Close</button></div>' +
    '<div id="historyDetailSlot"></div></div></section>'
  );
}

/** Every customer's history, without the fields that are the same on all records. */
export function historyScript(): string {
  const data: Record<string, unknown[]> = {};
  for (const { id } of SORTED) {
    data[id] = repairHistoryFor(id).map(({ accountId, accountName, stages, stageIndex, simulated, complaintSource, woStatus, ...rest }) => rest);
  }
  return '<script type="application/json" id="' + RO_HISTORY_SCRIPT_ID + '">' + jsonForHtmlScript(data) + "</script>";
}

export const RO_HISTORY_CSS = String.raw`/* repair order history */
.hist-panel{max-width:calc(var(--page) - 2 * var(--gutter));margin:var(--gap) auto 0;padding:14px 16px;background:var(--card);border:var(--border);border-radius:var(--radius);width:calc(100% - 2 * var(--gutter));border-top:3px solid var(--line-strong)}
.hist-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10px 16px;flex-wrap:wrap}
.hist-head h2{margin:0;font-size:15.5px;text-transform:none;letter-spacing:0;color:var(--text);font-weight:700}
.hist-list{list-style:none;margin:10px 0 0;padding:0;display:flex;flex-direction:column;gap:8px}
.hist-list:empty{margin:0}
.hist-head:has(.hist-choose:not([hidden])){align-items:center}
.hist-choose{min-height:44px;border:1px solid var(--control-line);background:transparent;color:var(--text);border-radius:var(--radius-sm);padding:6px 14px;font:inherit;font-size:13.5px;font-weight:600;cursor:pointer;font-family:inherit}
.hist-choose:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.hist-row{background:var(--card2);border:var(--border);border-radius:var(--radius-md);padding:10px 12px 4px}
.hist-row.on{border-color:var(--blue-line);box-shadow:inset 3px 0 0 var(--accent);background:var(--selected)}
.hist-top{display:flex;flex-wrap:wrap;align-items:center;gap:4px 14px;font-size:14px}
.hist-no{font-weight:800;color:var(--text)}
.hist-date{color:var(--muted);font-size:13px}
.hist-unit{font-weight:600}
.hist-tags{display:flex;flex-wrap:wrap;gap:6px;margin-left:auto}
.hist-w-on{background:var(--amber-bg);color:var(--amber-text);border-color:var(--amber-line)}
.hist-w-off{background:var(--gray-bg);color:var(--gray-text);border-color:var(--gray-line)}
.hist-cs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px 18px;margin:8px 0 0;font-size:13.5px;line-height:1.4}
.hist-cs dt{font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}
.hist-cs dd{margin:0}
.hist-actions{display:flex;flex-wrap:wrap;align-items:center;gap:0 12px}
.hist-open,.hist-close{min-height:44px;border:0;background:none;color:var(--accent);font:inherit;font-size:13.5px;font-weight:700;padding:0 10px;margin-left:-10px;border-radius:6px;cursor:pointer;text-decoration:underline;text-underline-offset:3px}
.hist-open:hover{background:var(--hover)}
.hist-close:hover{background:var(--hover);border-color:var(--accent)}
.hist-open:focus-visible,.hist-close:focus-visible,.hist-detail h3:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.hist-detail{margin:4px 0 8px;background:var(--card);border:1px solid var(--line-strong);border-radius:var(--radius);padding:8px 16px 16px}
.hist-detail-bar{display:flex;justify-content:space-between;align-items:center;gap:8px;border-bottom:1px solid var(--line);margin-bottom:12px;padding-bottom:8px}
.hist-detail h3{margin:0;font-size:14px;text-transform:uppercase;letter-spacing:.04em;color:var(--text)}
.hist-close{margin:0;border:1px solid var(--control-line);text-decoration:none;padding:0 14px;background:transparent;color:var(--text);border-radius:var(--radius-sm);font-family:inherit}
.hist-detail textarea,.hist-detail .ro-c .k span,.hist-detail .ro-c label span,.hist-detail #roComplaintSource,.hist-detail #roWoStatusNote,.hist-detail #roWoStatus,.hist-detail #woExtras,.hist-detail input,.hist-detail select,.hist-detail button.small{display:none}
.hist-detail .ro-fields>div:last-child .k{font-size:0}
.hist-detail .ro-fields>div:last-child .k::before{content:"Completed on";font-size:12px}
.hist-ro-text{overflow-wrap:anywhere}
@media(max-width:760px){.hist-cs{grid-template-columns:1fr;gap:4px;font-size:13px}.hist-cs>div{display:grid;grid-template-columns:84px minmax(0,1fr);gap:6px}.hist-cs dt{font-size:10.5px;letter-spacing:.02em;padding-top:2px}.hist-tags{margin-left:0;width:100%}.hist-row{padding:8px 10px 0}.hist-top{gap:2px 10px}.hist-detail{padding:8px 10px 12px;margin:4px -6px 6px}.hist-detail .ro-fields{grid-template-columns:1fr 1fr;font-size:14px}}`;

/** Runs inside the page's main closure and borrows its repair order detail. */
export const RO_HISTORY_JS = String.raw`(function(){
  var panel = $('roHistory');
  if (!panel) return;
  var data = {};
  try { data = JSON.parse($('ro-history-data').textContent) || {}; } catch (e) {}
  var list = $('historyList'), detail = $('historyDetail'), slot = $('historyDetailSlot');
  var roEl = $('repairOrder'), home = roEl.parentNode, homeNext = roEl.nextSibling;
  var sim = roEl.querySelector('.ro-sim'), simText = sim.textContent;
  var openNo = null, saved = null, extras = [];
  function escH(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
  function rows(){
    var id = panel.getAttribute('data-account');
    var acct = (seedData.accounts || []).filter(function(a){ return a.id === id; })[0];
    if (!acct) return [];
    return (data[id] || []).map(function(r){ return Object.assign({ accountId: id, accountName: acct.name, stages: RO_STAGES.slice(), stageIndex: RO_STAGES.length - 1, woStatus: WO_CLOSED_STATUS, complaintSource: 'demo-summary', simulated: true }, r); });
  }
  function rowHtml(ro){
    function c(k, v){ return '<div><dt>' + k + '</dt><dd>' + escH(v) + '</dd></div>'; }
    return '<li class="hist-row" data-history-ro="' + ro.roNumber + '">' +
      '<div class="hist-top"><span class="hist-no">' + ro.roNumber + '</span><span class="hist-date">' + ro.dateLabel + '</span>' +
      '<span class="hist-unit">' + escH(ro.unit) + '</span>' +
      '<span class="hist-tags"><span class="q-status ' + (ro.warranty.flagged ? 'hist-w-on' : 'hist-w-off') + '">' + escH(ro.warranty.label) + '</span>' +
      '<span class="q-status q-wo-done">' + ro.woStatus + '</span></span></div>' +
      '<dl class="hist-cs">' + c('Complaint', ro.complaint) + c('Cause', ro.cause) + c('Correction', ro.correction) + '</dl>' +
      '<div class="hist-actions"><button type="button" class="hist-open" data-open-history="' + ro.roNumber + '" aria-expanded="false" aria-label="View repair order ' + ro.roNumber + '">View repair order</button></div></li>';
  }
  function btnFor(no){ return list.querySelector('[data-open-history="' + no + '"]'); }
  function extra(after, cls, text){ var d = document.createElement('div'); d.className = cls; d.textContent = text; after.parentNode.insertBefore(d, after.nextSibling); extras.push(d); }
  // Hands the detail back to the open ticket exactly as it was.
  function release(){
    if (!openNo) return;
    var b = btnFor(openNo);
    if (b) { b.setAttribute('aria-expanded', 'false'); b.closest('li').classList.remove('on'); }
    extras.forEach(function(x){ x.remove(); }); extras = [];
    home.insertBefore(roEl, homeNext);
    panel.appendChild(detail); detail.hidden = true;
    sim.textContent = simText;
    ['roCause','roCorrection'].forEach(function(id){ $(id).readOnly = false; });
    $('roCause').value = saved.cause; $('roCorrection').value = saved.correction;
    shownRoNumber = saved.shown;
    openNo = null; saved = null;
  }
  function close(refocus){
    if (!openNo) return;
    var b = btnFor(openNo);
    release(); renderRepairOrder();
    if (refocus && b) b.focus();
  }
  function open(no){
    var ro = rows().filter(function(r){ return r.roNumber === no; })[0];
    if (!ro) return;
    if (openNo) release();
    saved = { cause: $('roCause').value, correction: $('roCorrection').value, shown: shownRoNumber };
    var keep = roSession;
    // Paint through the shared renderer, then put the open ticket's session straight back.
    roSession = { ticketKey: null, triaged: false, repairOrder: ro };
    shownRoNumber = null;
    renderRepairOrder();
    roSession = keep;
    $('woPrompt').hidden = !!keep.repairOrder;
    openNo = no;
    roEl.setAttribute('data-ro-created', 'false');
    sim.textContent = 'Completed repair order · read-only · synthetic demo data';
    $('roSource').textContent = ro.dateLabel;
    $('roStageLabel').textContent = 'All stages complete';
    Array.prototype.forEach.call($('roStages').children, function(li){ li.className = 'done'; li.removeAttribute('aria-current'); });
    ['roCause','roCorrection'].forEach(function(id){ $(id).readOnly = true; extra($(id), 'hist-ro-text', $(id).value); });
    $('roWoStatus').innerHTML = '<option>' + ro.woStatus + '</option>'; $('roWoStatus').disabled = true;
    extra($('roWoStatus'), 'q-status q-wo-done', ro.woStatus);
    var b = btnFor(no), li = b.closest('li');
    b.setAttribute('aria-expanded', 'true'); li.classList.add('on');
    li.appendChild(detail); slot.appendChild(roEl); detail.hidden = false;
    $('historyDetailTitle').focus({ preventScroll: true });
    detail.scrollIntoView({ block: 'start' });
  }
  var paint = renderRepairOrder;
  renderRepairOrder = function(){ if (openNo) release(); paint(); };
  list.addEventListener('click', function(e){
    var b = e.target.closest('[data-open-history]');
    if (!b) return;
    var no = b.getAttribute('data-open-history');
    if (no === openNo) close(true); else open(no);
  });
  $('historyClose').addEventListener('click', function(){ close(true); });
  detail.addEventListener('keydown', function(e){ if (e.key === 'Escape') close(true); });
  document.addEventListener('queue-customer-change', function(e){
    close(false);
    var id = e.detail.accountId;
    var acct = (seedData.accounts || []).filter(function(a){ return a.id === id; })[0];
    panel.setAttribute('data-account', acct ? id : '');
    $('historyChoose').hidden = !!id;
    var r = rows();
    list.innerHTML = r.map(rowHtml).join('');
    $('historyTitle').textContent = 'Repair order history' + (acct ? ' · ' + acct.name : '');
    $('historySummary').textContent = r.length ? r.length + ' completed repair order' + (r.length === 1 ? '' : 's') + ' · read-only · not part of the open queue' : (id ? 'There is no repair order history for this account.' : 'Choose a customer in the filter above to see their past repair orders.');
    list.dispatchEvent(new CustomEvent('ro-history-render', { bubbles: true }));
  });
})();
`;
