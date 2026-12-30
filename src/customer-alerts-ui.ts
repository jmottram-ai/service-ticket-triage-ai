/**
 * Customer alerts UI: preference, log, appointment setter, open work orders board,
 * simulated phone/banner, warranty toggle, and the no-update warning.
 * Simulated only: no SMS, email, mailto, sms, or network request.
 */

export const ALERT_GLYPH_SVG =
  '<svg class="alert-glyph" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" focusable="false">' +
  '<path fill="#0b1220" stroke="#e8eef8" stroke-width="1.4" d="M4 18c4-1 7-5 9-9 1 3 3 5 6 6 3-4 7-6 11-6-3 3-4 6-4 9 3 1 5 3 6 6-4-1-7-1-10 1-2 3-5 5-9 5 1-3 1-6 0-8-3 1-6 0-9-4z"/>' +
  "</svg>";

export const CUSTOMER_ALERTS_CSS = String.raw`/* customer alerts */
.kpi.k-noupdate::before{background:var(--med)}
.wo-board{max-width:calc(var(--page) - 2 * var(--gutter));margin:var(--gap) auto 0;padding:14px 16px;background:var(--card);border:var(--border);border-radius:var(--radius);width:calc(100% - 2 * var(--gutter))}
.wo-board h2{margin:0 0 8px;font-size:15.5px}
.wo-board-tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:8px}
.wo-board-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;max-height:280px;overflow:auto}
.wo-board-row{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;justify-content:space-between;border:var(--border);border-radius:var(--radius-md);padding:8px 10px;background:var(--card2)}
.wo-board-row button.wo-board-open{all:unset;cursor:pointer;font-weight:600;min-height:44px;display:flex;align-items:center}
.q-warranty{background:var(--amber-bg);color:var(--amber-text);border-color:var(--amber-line)}
.q-noupdate{background:var(--amber-bg);color:var(--amber-text);border:1px solid var(--amber-line);border-radius:999px;padding:2px 8px;font-size:12px;font-weight:700;display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap}
.q-noupdate button{min-height:32px}
.warranty-toggle,.cust-pref,.wo-extra{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px}
.warranty-toggle label,.cust-pref label,.wo-extra label{margin:0}
.cust-pref select,.wo-extra input,.wo-extra select{width:auto;min-height:44px}
.warranty-toggle label{display:inline-flex;flex-direction:row;align-items:center;gap:10px;width:fit-content;min-width:44px;min-height:44px;padding:0 8px 0 0;margin:0;cursor:pointer;line-height:1.2}
.warranty-toggle input{display:inline-block;flex:0 0 18px;width:18px;height:18px;min-width:18px;min-height:18px;margin:0;padding:0;cursor:pointer}
.cust-log{margin-top:12px;border:1px solid var(--line);border-radius:var(--radius-md);padding:10px 12px;background:var(--card2)}
.cust-log h3{margin:0 0 8px;font-size:13px}
.cust-log ol{margin:0;padding-left:18px}
.cust-log li{margin:0 0 8px}
.cust-log .sim-tag{display:inline-block;margin-left:6px;font-size:11px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:var(--muted)}
.ticket-tools{margin-top:10px}
.send-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px}
.cust-pref-compact{margin-top:0;gap:0;flex:none}
.cust-pref-compact select{min-height:32px;height:32px;padding:2px 6px;font-size:12.5px;max-width:96px}
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.alert-layer{position:fixed;inset:0;pointer-events:none;z-index:45}
.alert-phone,.alert-banner,.alert-tab{pointer-events:auto}
.alert-phone{position:fixed;right:16px;bottom:16px;width:320px;max-width:calc(100vw - 24px);background:#0b1220;color:#e8eef8;border:2px solid #d7e3f4;border-radius:28px;padding:18px 14px 14px;box-shadow:0 12px 32px rgba(0,0,0,.45);opacity:0;transform:translateY(24px);transition:transform .35s ease,opacity .35s ease}
.alert-phone.in{opacity:1;transform:translateY(0)}
.alert-phone.buzz{animation:alert-buzz .28s linear 1}
.alert-banner{position:fixed;left:10px;right:10px;top:68px;background:var(--card);color:var(--text);border:1px solid var(--line-strong);border-radius:14px;padding:10px 12px;box-shadow:var(--shadow);opacity:0;transform:translateY(-16px);transition:transform .35s ease,opacity .35s ease}
.alert-banner.in{opacity:1;transform:translateY(0)}
.alert-banner.buzz{animation:alert-buzz .28s linear 1}
.alert-sim{display:flex;align-items:center;gap:8px;font-size:11px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:var(--amber-text);margin:0 0 6px;padding-right:40px;min-width:0}
.alert-sim>span:last-child{min-width:0}
.alert-glyph-slot{display:inline-flex;align-items:center;justify-content:center;flex:0 0 28px;width:28px;height:28px;overflow:hidden}
.alert-msg{font-size:13.5px;line-height:1.4;margin:0 0 8px}
.alert-actions{display:flex;flex-wrap:wrap;gap:6px}
.alert-actions button,.alert-close,.alert-tab{min-height:44px;min-width:44px}
#alertApprove{background:var(--low);color:var(--on-green);border-color:var(--low);font-weight:700}
.alert-close{position:absolute;top:6px;right:8px;border:0;background:none;color:inherit;font-size:20px;cursor:pointer}
.alert-tabs{display:flex;gap:6px;margin-bottom:8px}
.alert-tab-wait{position:fixed;right:16px;bottom:16px;border:1px solid var(--line-strong);background:var(--card);color:var(--text);border-radius:999px;padding:8px 14px;font-weight:700;cursor:pointer;box-shadow:var(--shadow)}
.alert-glyph{display:block;flex:none;pointer-events:none}
@keyframes alert-buzz{0%,100%{transform:translateY(0)}25%{transform:translateY(0) translateX(-2px)}75%{transform:translateY(0) translateX(2px)}}
@media(prefers-reduced-motion:reduce){
  .alert-phone,.alert-banner{transition:none;transform:none}
  .alert-phone.buzz,.alert-banner.buzz{animation:none}
  .alert-glyph{transform:none}
}
.hist-detail .warranty-toggle,.hist-detail .cust-pref,.hist-detail .wo-extra,.hist-detail .cust-log,.hist-detail .alert-wo-actions{display:none!important}
`;

export const CUSTOMER_ALERTS_HTML = String.raw`
<section id="woBoard" class="wo-board" aria-labelledby="woBoardTitle">
  <h2 id="woBoardTitle">Open work orders</h2>
  <div class="wo-board-tools">
    <label for="woBoardFilter">Show</label>
    <select id="woBoardFilter">
      <option value="all">All open work orders</option>
      <option value="noupdate">No customer update</option>
      <option value="warranty">Warranty</option>
    </select>
    <label for="warnHours">No-update limit</label>
    <select id="warnHours">
      <option value="4">4 hours</option>
      <option value="24" selected>24 hours</option>
      <option value="48">48 hours</option>
    </select>
  </div>
  <ul class="wo-board-list" id="woBoardList"></ul>
</section>
`;

export const CUSTOMER_ALERTS_OVERLAY = String.raw`
<div class="alert-layer" id="alertLayer">
  <div class="sr-only" id="alertLive" aria-live="polite"></div>
  <div class="alert-phone" id="alertPhone" hidden>
    <button type="button" class="alert-close" id="alertPhoneClose" aria-label="Close simulated notification">×</button>
    <div class="alert-sim"><span class="alert-glyph-slot" aria-hidden="true">${ALERT_GLYPH_SVG}</span><span>Simulated · nothing was sent</span></div>
    <div class="alert-tabs" id="alertPhoneTabs" hidden>
      <button type="button" class="small" id="alertTabText">Text</button>
      <button type="button" class="small" id="alertTabEmail">Email</button>
    </div>
    <p class="alert-msg" id="alertPhoneMsg"></p>
    <div class="alert-actions" id="alertPhoneActions"></div>
  </div>
  <div class="alert-banner" id="alertBanner" hidden>
    <button type="button" class="alert-close" id="alertBannerClose" aria-label="Close simulated notification">×</button>
    <div class="alert-sim"><span class="alert-glyph-slot" aria-hidden="true">${ALERT_GLYPH_SVG}</span><span>Simulated · nothing was sent</span></div>
    <p class="alert-msg" id="alertBannerMsg"></p>
    <div class="alert-actions" id="alertBannerActions"></div>
  </div>
  <button type="button" class="alert-tab-wait" id="alertWaitTab" hidden></button>
</div>
`;

export const CUSTOMER_ALERTS_JS = String.raw`(function(){
  var layerNow = Date.now();
  if (!queueStore.updates) queueStore.updates = {};
  if (!queueStore.replies) queueStore.replies = {};
  if (!queueStore.approvals) queueStore.approvals = {};
  if (!queueStore.warnHours) queueStore.warnHours = DEFAULT_WARN_HOURS;
  if ($('warnHours')) $('warnHours').value = String(queueStore.warnHours);

  function prefOf(it){ return it && (it.customerPref === 'Email' || it.customerPref === 'Both') ? it.customerPref : 'Text'; }
  function warrantyOf(it){
    if (!it) return false;
    if (typeof it.warranty === 'boolean') return it.warranty;
    if (it.workOrder && it.workOrder.warranty) return !!it.workOrder.warranty.flagged;
    return false;
  }
  function ageHoursOf(it){
    if (it && it.lastCustomerUpdateAt) return hoursSince(it.lastCustomerUpdateAt, Date.now());
    if (it && typeof it.seedAgeHours === 'number') return it.seedAgeHours;
    if (it && it.createdAt) return hoursSince(Date.parse(it.createdAt), Date.now());
    return 0;
  }
  function warnLimit(){ return WARN_HOUR_CHOICES.indexOf(+queueStore.warnHours) >= 0 ? +queueStore.warnHours : DEFAULT_WARN_HOURS; }
  function isOpenItem(it){ return it && it.status !== 'Closed'; }
  function overdueOf(it){ return isOpenItem(it) && isOverdue(ageHoursOf(it), warnLimit()); }
  function overdueCount(){
    var n = 0;
    allQueueItems().forEach(function(it){ if ((!queueAccountId || it.accountId === queueAccountId) && overdueOf(it)) n++; });
    return n;
  }
  function snap(it){
    var wo = it && it.workOrder || {};
    return { status: it && it.status, woStatus: wo.woStatus || (it && it.status === 'Closed' && wo ? 'Completed' : null), stageIndex: wo.stageIndex, appointmentDate: wo.appointmentDate, appointmentWindow: wo.appointmentWindow, techName: wo.techName };
  }
  function ctxOf(it){
    var wo = it && it.workOrder || {};
    return { equipment: wo.equipment || (it && it.triage && it.triage.equipment && it.triage.equipment.type) || '', woNumber: wo.roNumber || '', ticketNumber: it && it.id, date: wo.appointmentDate, window: wo.appointmentWindow };
  }
  function logUpdate(it, entry){
    if (!it) return;
    var list = queueStore.updates[it.id] ? queueStore.updates[it.id].slice() : [];
    list.unshift(entry);
    queueStore.updates[it.id] = list;
    updateQueueItem(it.id, { lastCustomerUpdateAt: Date.now(), seedAgeHours: 0 });
    saveQueueStore();
  }
  function currentItem(){ return findQueueItem(currentQueueId); }

  var alertQueue = [], alertBusy = false, alertTimer = null, showing = null, held = false;
  function phoneMode(){ return window.innerWidth <= 760; }
  function reduceMotion(){ return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function hideAlert(){
    ['alertPhone','alertBanner'].forEach(function(id){ var el = $(id); if (el) { el.hidden = true; el.classList.remove('in','buzz'); } });
    showing = null;
    paintWaitTab();
  }
  function paintWaitTab(){
    var tab = $('alertWaitTab');
    if (!tab) return;
    var n = Object.keys(queueStore.approvals || {}).filter(function(k){ return queueStore.approvals[k] && queueStore.approvals[k].open; }).length;
    tab.hidden = n < 1 || (!!showing && showing.kind === 'Estimate ready');
    tab.textContent = n === 1 ? '1 approval waiting' : n + ' approvals waiting';
  }
  function fillAlertUi(alert){
    var phone = phoneMode();
    var box = $(phone ? 'alertBanner' : 'alertPhone');
    var msg = $(phone ? 'alertBannerMsg' : 'alertPhoneMsg');
    var actions = $(phone ? 'alertBannerActions' : 'alertPhoneActions');
    var other = $(phone ? 'alertPhone' : 'alertBanner');
    other.hidden = true;
    box.hidden = false;
    var pref = alert.channel;
    var tabs = $('alertPhoneTabs');
    if (tabs) tabs.hidden = phone || pref !== 'Both';
    var text = pref === 'Email' ? alert.emailText : alert.text;
    msg.textContent = text;
    actions.innerHTML = '';
    var live = findQueueItem(alert.itemId);
    var pending = queueStore.approvals[alert.itemId];
    var canApprove = alert.kind === 'Estimate ready' && pending && pending.open && live && live.workOrder && live.workOrder.woStatus === 'Waiting for Approval';
    if (canApprove) {
      var ap = document.createElement('button'); ap.type = 'button'; ap.className = 'small'; ap.id = 'alertApprove'; ap.textContent = 'Approve';
      ap.addEventListener('click', function(){ approveEstimate(alert.itemId); });
      actions.appendChild(ap);
    }
    CANNED_REPLIES.forEach(function(r){
      var b = document.createElement('button'); b.type = 'button'; b.className = 'small'; b.textContent = r;
      b.addEventListener('click', function(){ customerReply(alert.itemId, r); });
      actions.appendChild(b);
    });
    var glyph = box.querySelector('.alert-glyph');
    if (glyph) {
      if (!reduceMotion()) {
        glyph.style.transition = 'none';
        glyph.style.opacity = '0'; glyph.style.transform = 'translateY(-6px)';
        void glyph.getBoundingClientRect();
        requestAnimationFrame(function(){ glyph.style.transition = 'transform .9s ease, opacity .9s ease'; glyph.style.opacity = '1'; glyph.style.transform = 'translate(0,0)'; setTimeout(function(){ glyph.style.opacity = '0'; glyph.style.transform = 'translateY(-6px)'; }, 700); });
      } else { glyph.style.opacity = '1'; glyph.style.transform = 'none'; }
    }
    if (!reduceMotion()) { box.classList.add('in'); box.classList.add('buzz'); }
    else { box.classList.add('in'); }
    $('alertLive').textContent = 'Simulated · nothing was sent. ' + text;
  }
  function scheduleHide(){
    clearTimeout(alertTimer);
    alertTimer = setTimeout(function(){
      if (held) { scheduleHide(); return; }
      hideAlert();
      alertBusy = false;
      pumpAlerts();
    }, 6000);
  }
  function pumpAlerts(){
    if (alertBusy || !alertQueue.length) { paintWaitTab(); return; }
    alertBusy = true;
    showing = alertQueue.shift();
    fillAlertUi(showing);
    scheduleHide();
  }
  function enqueueAlert(alert){
    alertQueue.push(alert);
    pumpAlerts();
  }
  // Send customer update: answer the customer's latest quick reply once, otherwise send the normal update.
  function sendCustomerUpdate(it){
    var pending = it && queueStore.replies[it.id];
    if (!pending || pending.answered || !pending.text) { fireAlert(it, 'General update'); return; }
    var live = findQueueItem(it.id) || it;
    var wo = live.workOrder || {};
    var built = buildReplyAnswer(pending.text, {
      equipment: wo.equipment || (live.triage && live.triage.equipment && live.triage.equipment.type) || '',
      woNumber: wo.roNumber || '', ticketNumber: live.id,
      woStatus: wo.woStatus || null, stageIndex: wo.stageIndex, closed: live.status === 'Closed',
      appointmentDate: wo.appointmentDate || null, appointmentWindow: wo.appointmentWindow || null
    });
    pending.answered = true;
    var channel = channelLabel(prefOf(live));
    logUpdate(live, { kind: built.kind, side: 'Service team', channel: channel, at: new Date().toISOString(), text: channel === 'Email' ? built.emailText : built.text, simulated: true });
    saveQueueStore();
    enqueueAlert({ itemId: live.id, kind: built.kind, channel: channel, text: built.text, emailText: built.emailText, approvalOpen: false });
    renderCustomerChrome();
  }
  function sideOf(e){
    if (e.side) return e.side;
    return e.kind === 'Customer reply' || e.kind === 'Estimate approved' ? 'Customer' : 'Service team';
  }
  function logLine(e){
    return '<li><b>' + sideOf(e) + '</b> · ' + e.kind + ' · ' + e.channel + ' · ' + formatEt(e.at) + '<span class="sim-tag">Simulated</span><div>' + String(e.text || '').replace(/</g,'&lt;') + '</div></li>';
  }
  function fireAlert(it, kind){
    if (!it || !kind) return;
    var built = buildAlert(kind, ctxOf(it));
    var channel = channelLabel(prefOf(it));
    var entry = { kind: kind, channel: channel, at: new Date().toISOString(), text: channel === 'Email' ? built.emailText : built.text, simulated: true };
    logUpdate(it, entry);
    var openApproval = kind === 'Estimate ready' && it.workOrder && (it.workOrder.woStatus === 'Waiting for Approval' || !it.workOrder.woStatus);
    if (openApproval) {
      queueStore.approvals[it.id] = { open: true, at: entry.at };
      saveQueueStore();
    } else if (kind === 'Estimate ready' && queueStore.approvals[it.id]) {
      queueStore.approvals[it.id].open = false;
      saveQueueStore();
    }
    enqueueAlert({ itemId: it.id, kind: kind, channel: channel, text: built.text, emailText: built.emailText, approvalOpen: !!openApproval });
    renderCustomerChrome();
  }
  function maybeAlert(action, prev, nextItem){
    var kind = alertForAction(action, prev, snap(nextItem));
    if (kind) fireAlert(nextItem, kind);
  }
  function customerReply(id, reply){
    var it = findQueueItem(id);
    if (!it) return;
    // Remember the latest unanswered reply so the next Send customer update answers it.
    queueStore.replies[id] = { text: reply, answered: false };
    logUpdate(it, { kind: 'Customer reply', side: 'Customer', channel: channelLabel(prefOf(it)), at: new Date().toISOString(), text: reply, simulated: true });
    renderCustomerChrome();
  }
  function approveEstimate(id){
    var it = findQueueItem(id);
    var pending = queueStore.approvals[id];
    if (!it || !it.workOrder || !pending || !pending.open) return;
    if (it.workOrder.woStatus !== 'Waiting for Approval') {
      pending.open = false; saveQueueStore(); paintWaitTab(); hideAlert(); return;
    }
    var nextStatus = it.workOrder.techName ? 'Tech Assigned' : 'Waiting for Tech';
    var synced = applyStatus(nextStatus, it.workOrder.stageIndex);
    var wo = Object.assign({}, it.workOrder, { woStatus: synced.woStatus, stageIndex: synced.stageIndex, estimateSent: true });
    updateQueueItem(id, { workOrder: wo });
    pending.open = false;
    logUpdate(findQueueItem(id), { kind: 'Estimate approved', channel: channelLabel(prefOf(it)), at: new Date().toISOString(), text: 'Estimate approved by customer (simulated)', simulated: true });
    if (currentQueueId === id) { roSession.repairOrder = wo; renderRepairOrder(); }
    var msg = phoneMode() ? $('alertBannerMsg') : $('alertPhoneMsg');
    if (msg) msg.textContent = 'Approved. Thank you.';
    var actions = phoneMode() ? $('alertBannerActions') : $('alertPhoneActions');
    if (actions) actions.innerHTML = '';
    renderQueue(); renderAccountChips(); renderCustomerChrome();
    setTimeout(function(){ hideAlert(); alertBusy = false; pumpAlerts(); }, 1400);
  }

  function renderLog(it){
    var box = $('custLog');
    if (!box) return;
    var list = (it && queueStore.updates[it.id]) || [];
    if (!it) { box.hidden = true; return; }
    box.hidden = false;
    var html = '<h3>Customer updates</h3>';
    if (!list.length) html += '<p class="muted">No customer updates yet.</p>';
    else {
      html += '<ol>';
      list.forEach(function(e){
        html += logLine(e);
      });
      html += '</ol>';
    }
    box.innerHTML = html;
  }
  function renderBoard(){
    var list = $('woBoardList');
    if (!list) return;
    var filter = $('woBoardFilter') ? $('woBoardFilter').value : 'all';
    list.innerHTML = '';
    allQueueItems().filter(function(it){
      if (queueAccountId && it.accountId !== queueAccountId) return false;
      if (!isWorkOrderItem(it) || it.status === 'Closed') return false;
      if (filter === 'noupdate' && !overdueOf(it)) return false;
      if (filter === 'warranty' && !warrantyOf(it)) return false;
      var tile = $('queueStatusFilter') ? $('queueStatusFilter').value : '';
      if (tile === 'opentickets' || tile === 'newtickets') return false;
      if (tile === 'wo:Waiting for Parts' || tile === 'wo:Waiting for Approval' || tile === 'completeopen') {
        if (woStatusOf(it) !== (tile === 'completeopen' ? 'Complete, waiting to close' : tile.slice(3))) return false;
      }
      if (tile === 'noupdate' && !overdueOf(it)) return false;
      return true;
    }).forEach(function(it){
      var li = document.createElement('li'); li.className = 'wo-board-row';
      var b = document.createElement('button'); b.type = 'button'; b.className = 'wo-board-open'; b.textContent = (it.workOrder && it.workOrder.roNumber ? it.workOrder.roNumber + ' · ' : '') + queueTitleFor(it);
      b.addEventListener('click', function(){ openQueueItem(it.id); });
      li.appendChild(b);
      var tags = document.createElement('div'); tags.className = 'queue-side';
      var st = document.createElement('span'); st.className = 'q-status ' + woStatusClass(woStatusOf(it)); st.textContent = woStatusOf(it);
      tags.appendChild(st);
      if (warrantyOf(it)) { var w = document.createElement('span'); w.className = 'q-status q-warranty'; w.textContent = 'Warranty'; tags.appendChild(w); }
      if (overdueOf(it)) tags.appendChild(warnTag(it));
      li.appendChild(tags);
      list.appendChild(li);
    });
  }
  function warnTag(it){
    var wrap = document.createElement('span'); wrap.className = 'q-noupdate';
    wrap.appendChild(document.createTextNode(warningLabel(ageHoursOf(it))));
    var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'small'; btn.textContent = 'Send update';
    btn.addEventListener('click', function(e){ e.stopPropagation(); sendCustomerUpdate(it); });
    wrap.appendChild(btn);
    return wrap;
  }
  var chromeBound = false;
  function ensureChrome(){
    if (chromeBound) return;
    if (!$('ticketWarranty') || !$('woWarranty')) return;
    chromeBound = true;
    $('ticketWarranty').addEventListener('change', function(){ setWarranty($('ticketWarranty').checked); });
    $('woWarranty').addEventListener('change', function(){ setWarranty($('woWarranty').checked); });
    $('ticketPref').addEventListener('change', function(){ setPref($('ticketPref').value); });
    $('woPref').addEventListener('change', function(){ setPref($('woPref').value); });
    $('ticketSendUpdate').addEventListener('click', function(){ var it = currentItem(); if (it) sendCustomerUpdate(it); });
    $('woSendUpdate').addEventListener('click', function(){ var it = currentItem(); if (it) sendCustomerUpdate(it); });
    $('woSaveAppt').addEventListener('click', saveAppointment);
    $('woTech').addEventListener('change', saveTech);
    $('woOnTheWay').addEventListener('click', function(){
      var it = currentItem(); if (!it || !it.workOrder) return;
      maybeAlert('techOnTheWay', snap(it), it);
    });
    $('woSendEstimate').addEventListener('click', function(){
      var it = currentItem(); if (!it || !it.workOrder) return;
      var wo = Object.assign({}, it.workOrder, { estimateSent: true });
      updateQueueItem(it.id, { workOrder: wo });
      fireAlert(findQueueItem(it.id), 'Estimate ready');
    });
    $('woViewApproval').addEventListener('click', function(){
      var it = currentItem(); if (!it) return;
      var pending = queueStore.approvals[it.id];
      if (!pending || !pending.open) return;
      var built = buildAlert('Estimate ready', ctxOf(it));
      enqueueAlert({ itemId: it.id, kind: 'Estimate ready', channel: channelLabel(prefOf(it)), text: built.text, emailText: built.emailText, approvalOpen: true });
    });
  }
  function setWarranty(on){
    var it = currentItem(); if (!it) return;
    var patch = { warranty: !!on };
    if (it.workOrder) patch.workOrder = Object.assign({}, it.workOrder, { warranty: { flagged: !!on, label: on ? 'Warranty flag: review coverage before billing' : 'Warranty flag: none detected' } });
    updateQueueItem(it.id, patch);
    if (it.workOrder && roSession.repairOrder) roSession.repairOrder = Object.assign({}, roSession.repairOrder, { warranty: { flagged: !!on, label: on ? "Warranty flag: review coverage before billing" : "Warranty flag: none detected" } });
    renderRepairOrder(); renderQueue(); renderCustomerChrome();
  }
  function setPref(v){
    var it = currentItem(); if (!it) return;
    updateQueueItem(it.id, { customerPref: v === 'Email' || v === 'Both' ? v : 'Text' });
  }
  function saveAppointment(){
    var it = currentItem(); if (!it || !it.workOrder) return;
    var date = $('woApptDate').value, windowName = $('woApptWindow').value;
    if (!date || !windowName) return;
    var prev = snap(it);
    if (it.workOrder.appointmentDate === date && it.workOrder.appointmentWindow === windowName) return;
    var wo = Object.assign({}, it.workOrder, { appointmentDate: date, appointmentWindow: windowName });
    updateQueueItem(it.id, { workOrder: wo });
    roSession.repairOrder = wo;
    maybeAlert('saveAppointment', prev, findQueueItem(it.id));
    renderRepairOrder(); renderQueue();
  }
  function saveTech(){
    var it = currentItem(); if (!it || !it.workOrder) return;
    var wo = Object.assign({}, it.workOrder, { techName: $('woTech').value || null });
    updateQueueItem(it.id, { workOrder: wo });
    roSession.repairOrder = wo;
    renderCustomerChrome();
  }
  function renderCustomerChrome(){
    ensureChrome();
    var it = currentItem();
    var tools = $('ticketTools');
    if (tools) tools.hidden = !it;
    if (it) {
      if ($('ticketWarranty')) $('ticketWarranty').checked = warrantyOf(it);
      if ($('ticketPref')) $('ticketPref').value = prefOf(it);
    }
    var woOpen = !!(it && it.workOrder && it.status === 'Converted to WO');
    if ($('woExtras')) $('woExtras').hidden = !woOpen;
    if (woOpen) {
      $('woWarranty').checked = warrantyOf(it);
      $('woPref').value = prefOf(it);
      $('woApptDate').value = it.workOrder.appointmentDate || '';
      $('woApptWindow').value = it.workOrder.appointmentWindow || '';
      $('woTech').value = it.workOrder.techName || '';
      var canRoad = !!(it.workOrder.appointmentDate && it.workOrder.techName);
      $('woOnTheWay').disabled = !canRoad;
      var waiting = it.workOrder.woStatus === 'Waiting for Approval' && !it.workOrder.estimateSent;
      $('woSendEstimate').hidden = !waiting;
      var pending = queueStore.approvals[it.id];
      if (pending && pending.open && it.workOrder.woStatus !== 'Waiting for Approval') { pending.open = false; saveQueueStore(); }
      $('woViewApproval').hidden = !(pending && pending.open);
      renderLog(it);
    }
    if (it) {
      var ticketLog = $('custLogTicket');
      if (ticketLog) {
        var list = queueStore.updates[it.id] || [];
        ticketLog.innerHTML = '<h3>Customer updates</h3>' + (list.length ? '<ol>' + list.map(logLine).join('') + '</ol>' : '<p class="muted">No customer updates yet.</p>');
      }
    }
    renderBoard();
    paintWaitTab();
    var tile = $('kpiNoUpdate');
    if (tile) tile.textContent = String(overdueCount());
  }

  function decorateRows(){
    Array.prototype.forEach.call(document.querySelectorAll('#queueList .queue-row'), function(li){
      var it = findQueueItem(li.getAttribute('data-queue-id'));
      if (!it) return;
      var side = li.querySelector('.queue-side');
      if (!side) return;
      if (warrantyOf(it) && !side.querySelector('.q-warranty')) {
        var w = document.createElement('span'); w.className = 'q-status q-warranty'; w.textContent = 'Warranty';
        side.insertBefore(w, side.querySelector('.queue-close'));
      }
      if (overdueOf(it) && !side.querySelector('.q-noupdate')) side.insertBefore(warnTag(it), side.querySelector('.queue-close'));
    });
  }

  var draw = renderQueue;
  renderQueue = function(){
    var filter = $('queueStatusFilter') && $('queueStatusFilter').value;
    draw();
    if (filter === 'warranty') {
      Array.prototype.forEach.call($('queueList').querySelectorAll('.queue-row'), function(li){
        var it = findQueueItem(li.getAttribute('data-queue-id'));
        if (!warrantyOf(it)) li.remove();
      });
    }
    if (filter === 'noupdate') {
      Array.prototype.forEach.call($('queueList').querySelectorAll('.queue-row'), function(li){
        var it = findQueueItem(li.getAttribute('data-queue-id'));
        if (!overdueOf(it)) li.remove();
      });
    }
    decorateRows();
    renderCustomerChrome();
  };
  var open = openQueueItem;
  openQueueItem = function(id){ open(id); renderCustomerChrome(); };
  var paintRo = renderRepairOrder;
  renderRepairOrder = function(){ paintRo(); renderCustomerChrome(); };

  if ($('woBoardFilter')) $('woBoardFilter').addEventListener('change', renderBoard);
  if ($('warnHours')) $('warnHours').addEventListener('change', function(){
    queueStore.warnHours = +$('warnHours').value; saveQueueStore(); renderQueue();
  });
  if ($('queueStatusFilter') && !$('queueStatusFilter').querySelector('option[value="warranty"]')) {
    var ow = document.createElement('option'); ow.value = 'warranty'; ow.textContent = 'Warranty';
    var ou = document.createElement('option'); ou.value = 'noupdate'; ou.textContent = 'No customer update';
    $('queueStatusFilter').appendChild(ow); $('queueStatusFilter').appendChild(ou);
  }

  function closeAlert(){ hideAlert(); alertBusy = false; pumpAlerts(); }
  $('alertPhoneClose').addEventListener('click', closeAlert);
  $('alertBannerClose').addEventListener('click', closeAlert);
  $('alertWaitTab').addEventListener('click', function(){
    var id = Object.keys(queueStore.approvals).filter(function(k){ return queueStore.approvals[k] && queueStore.approvals[k].open; })[0];
    if (!id) return;
    openQueueItem(id);
    $('woViewApproval').click();
  });
  ['alertPhone','alertBanner'].forEach(function(id){
    var el = $(id);
    el.addEventListener('mouseenter', function(){ held = true; });
    el.addEventListener('mouseleave', function(){ held = false; });
    el.addEventListener('focusin', function(){ held = true; });
    el.addEventListener('focusout', function(){ held = false; });
  });
  if ($('alertTabEmail')) $('alertTabEmail').addEventListener('click', function(){ if (showing) $('alertPhoneMsg').textContent = showing.emailText; });
  if ($('alertTabText')) $('alertTabText').addEventListener('click', function(){ if (showing) $('alertPhoneMsg').textContent = showing.text; });
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && showing) closeAlert(); });

  window.__serviceAlerts = {
    fire: fireAlert, sendUpdate: sendCustomerUpdate, approve: approveEstimate, overdueCount: overdueCount, overdueOf: overdueOf, ageHoursOf: ageHoursOf, warrantyOf: warrantyOf,
    snap: snap, maybeAlert: maybeAlert, queueStore: function(){ return queueStore; }
  };

  // Close a work order: Complete alert, once.
  var closeHandlerNote = true;

  renderQueue();
})();
`;
