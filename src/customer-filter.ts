/**
 * Customer filter for the service queue. It reads and writes the same state as ?account=
 * (queueAccountId in the page), so there is one selected customer everywhere.
 */
import { MAP_ACCOUNTS, type OpenBreakdown } from "./queue.ts";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const SORTED = MAP_ACCOUNTS.slice().sort((a, b) => a.name.localeCompare(b.name, "en"));

export function customerFilterHtml(selected: { accountId: string; accountName: string } | null, countFor: (id: string) => OpenBreakdown | { open: number }): string {
  const opt = (id: string, name: string) =>
    '<option value="' + id + '"' + (selected?.accountId === id ? " selected" : "") + ">" + esc(name) + " (" + countFor(id).open + ")</option>";
  const extra = selected && !MAP_ACCOUNTS.some((a) => a.id === selected.accountId) ? opt(selected.accountId, selected.accountName) : "";
  return '<div class="queue-filter"><label for="queueCustomerFilter">Customer</label>' +
    '<select id="queueCustomerFilter" aria-describedby="queueCustomerHint"><option value=""' + (selected ? "" : " selected") + ">All customers</option>" +
    extra + SORTED.map((a) => opt(a.id, a.name)).join("") + "</select>" +
    '<span class="sr-only" id="queueCustomerHint">Numbers show open tickets and work orders.</span>' +
    '<button type="button" class="queue-clear" id="queueCustomerClear"' + (selected ? "" : " hidden") + ">Clear customer</button></div>";
}

export const CUSTOMER_FILTER_CSS = String.raw`/* customer filter */
.sr-only{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
.queue-tools{width:100%;gap:8px 18px}
.queue-tools #resetDemoData{margin-left:auto}
.queue-filter{display:flex;align-items:center;gap:8px;max-width:100%}
.queue-filter label{margin:0;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted)}
.queue-tools #queueCustomerFilter{width:270px;max-width:100%;min-width:0;text-overflow:ellipsis}
.queue-tools #queueCustomerFilter.on{border-color:var(--accent);background:var(--selected);font-weight:600}
.queue-clear{flex:none;border:1px solid var(--control-line);background:transparent;color:var(--text);border-radius:var(--radius-sm);padding:6px 11px;font:inherit;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit}
.queue-clear:hover{background:var(--hover);border-color:var(--accent)}
.queue-clear:focus-visible,.queue-tools select:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.queue-empty{padding:18px 14px;border:1px dashed var(--line-strong);border-radius:var(--radius-md);text-align:center;color:var(--text)}
.queue-empty p{margin:0 0 10px}
.queue-empty div{display:flex;flex-wrap:wrap;justify-content:center;gap:8px}
.queue-empty .queue-clear{min-height:44px}
@media(max-width:760px){.queue-head>div,.queue-tools,.queue-filter{width:100%}.queue-filter{flex-wrap:wrap}.queue-filter label{width:68px}.queue-tools .queue-filter select,.queue-tools #queueCustomerFilter{flex:1 1 0;width:0;min-height:44px;font-size:14px}.queue-clear{min-height:44px;width:100%}.queue-tools #resetDemoData{margin-left:auto}}
`;

/** Runs inside the page's main closure, after the deep link has been applied. */
export const CUSTOMER_FILTER_JS = String.raw`(function(){
  var sel = $('queueCustomerFilter'), clearBtn = $('queueCustomerClear'), status = $('queueStatusFilter');
  var linked = accountLink && accountLink.accountId ? accountLink : null;
  function known(id){ return (seedData.accounts || []).filter(function(a){ return a.id === id; })[0] || null; }
  function nameOf(id){ var a = known(id); return a ? a.name : (linked && linked.accountId === id ? linked.accountName : id); }
  function sync(){
    var counts = {};
    allQueueItems().forEach(function(it){ if (it.accountId && it.status !== 'Closed') counts[it.accountId] = (counts[it.accountId] || 0) + 1; });
    Array.prototype.forEach.call(sel.options, function(o){
      if (!o.value) return;
      var t = nameOf(o.value) + ' (' + (counts[o.value] || 0) + ')';
      if (o.textContent !== t) o.textContent = t;
    });
    sel.value = queueAccountId || '';
    sel.classList.toggle('on', !!queueAccountId);
    clearBtn.hidden = !queueAccountId;
    var list = $('queueList');
    if (queueAccountId && !list.querySelector('.queue-row')) {
      var label = status.options[status.selectedIndex].textContent;
      list.innerHTML = '';
      var li = document.createElement('li'); li.className = 'queue-empty';
      var p = document.createElement('p');
      p.textContent = status.value === 'open' ? nameOf(queueAccountId) + ' has no open tickets or work orders.' : 'Nothing for ' + nameOf(queueAccountId) + ' matches "' + label + '".';
      var box = document.createElement('div');
      var past = 0;
      if (status.value === 'wo:' + WO_CLOSED_STATUS && known(queueAccountId) && $('ro-history-data')) { try { past = (JSON.parse($('ro-history-data').textContent)[queueAccountId] || []).length; } catch (e) {} }
      if (past) {
        p.textContent = 'No work orders for ' + nameOf(queueAccountId) + ' have been completed in this queue. Their ' + past + ' past repair order' + (past === 1 ? ' is' : 's are') + ' in the history below.';
        add('See past repair orders', function(){ var f = document.querySelector('#historyList .hist-open'); if (f) { $('roHistory').scrollIntoView({ block: 'start' }); f.focus({ preventScroll: true }); } });
      }
      function add(text, fn){ var b = document.createElement('button'); b.type = 'button'; b.className = 'queue-clear'; b.textContent = text; b.addEventListener('click', fn); box.appendChild(b); }
      if (status.value !== 'all') add('Show all statuses', function(){ status.value = 'all'; renderQueue(); status.focus(); });
      add('Show all customers', function(){ choose(null); sel.focus(); });
      li.appendChild(p); li.appendChild(box); list.appendChild(li);
    }
  }
  function choose(id){
    id = id && (known(id) || (linked && linked.accountId === id)) ? id : null;
    if (id === queueAccountId) return;
    var cur = findQueueItem(currentQueueId);
    if (id && cur && cur.accountId !== id) {
      // Put away the other customer's item, but never discard text the visitor typed.
      var untouched = $('text').value.trim() === String(cur.text).trim();
      currentQueueId = null;
      if (untouched) {
        $('text').value = ''; $('count').textContent = '0';
        roSession = reduceRoSession(roSession, { type: 'load', ticketKey: null }); renderRepairOrder();
        $('results').hidden = true; $('empty').hidden = false;
      }
    }
    queueAccountId = id;
    accountLink = !id ? null : (linked && linked.accountId === id ? linked : { accountId: id, accountName: nameOf(id) });
    $('accountBanner').hidden = !id;
    if (id) {
      $('accountBannerName').textContent = accountLink.accountName;
      $('backToMap').href = mapUrlFor(id);
      $('viewAccountOnMap').href = mapUrlFor(id);
      $('sampleLabel').textContent = 'Open tickets & work orders for this account';
      $('empty').innerHTML = 'Results will appear here. Pick a ticket or work order on the left and click <b>Triage ticket</b>.';
      renderAccountChips();
    } else {
      $('sampleLabel').textContent = 'Try a synthetic sample';
      $('empty').innerHTML = 'Results will appear here. Pick a sample on the left and click <b>Triage ticket</b>.';
      samples = []; $('samples').innerHTML = '';
      fetch('/api/samples').then(function(r){ return r.json(); }).then(function(d){ if (!queueAccountId) renderChips(d.samples || [], false); });
    }
    $('queueList').scrollTop = 0;
    var params = new URLSearchParams(location.search);
    ['account', 'accountName', 'openTickets'].forEach(function(k){ params.delete(k); });
    var q = params.toString();
    q = [id ? 'account=' + encodeURIComponent(id) : '', q].filter(Boolean).join('&');
    try { history.replaceState(history.state, '', location.pathname + (q ? '?' + q : '') + location.hash); } catch (e) {}
    var bar = $('suiteHandoff'), back = bar && bar.querySelector('.suite-back');
    if (bar && bar.getAttribute('data-from') !== 'inventory') {
      if (back) {
        back.href = MAP_ORIGIN_URL + '/' + (known(id) ? '?account=' + encodeURIComponent(id) : '');
        $('backToMap').hidden = true; $('backToMap').setAttribute('data-suite-restore', '');
      }
    }
    renderQueue();
    document.dispatchEvent(new CustomEvent('queue-customer-change', { detail: { accountId: id } }));
  }
  var draw = renderQueue;
  renderQueue = function(){ draw(); sync(); };
  sel.addEventListener('change', function(){ choose(sel.value || null); });
  clearBtn.addEventListener('click', function(){ choose(null); sel.focus(); });
  var jump = $('historyChoose');
  if (jump) jump.addEventListener('click', function(){ sel.scrollIntoView({ block: 'center' }); sel.focus({ preventScroll: true }); });
  sync();
})();
`;
