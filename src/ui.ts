import { accountPayloadScript, parseAccountQuery, type AccountDeepLink } from "./account-context.ts";

/** Single-page static UI, served by the Worker at "/". No build step, no external assets. */
export const UI_HTML = String.raw`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Service Ticket &amp; Quote Triage AI · Jason Mottram</title>
<meta name="description" content="Turn messy service emails, breakdown reports, and parts quote requests into structured triage. Demo Mode is free; bring your own key for live AI.">
<!-- Open Graph / LinkedIn link preview -->
<meta property="og:type" content="website" />
<meta property="og:url" content="https://triage.jmottram-ai.com/" />
<meta property="og:title" content="Service Ticket &amp; Quote Triage AI · Jason Mottram" />
<meta property="og:description" content="Turns messy service emails, breakdown reports, and parts quote requests into structured triage: priority, category, probable parts, and a draft reply. $0 Demo Mode." />
<meta property="og:image" content="https://triage.jmottram-ai.com/og-preview.png" />
<meta property="og:image:type" content="image/png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="Service Ticket &amp; Quote Triage AI · Jason Mottram live demo" />
<meta property="og:site_name" content="Jason Mottram · Applied AI Portfolio" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="Service Ticket &amp; Quote Triage AI · Jason Mottram" />
<meta name="twitter:description" content="Turns messy service emails, breakdown reports, and parts quote requests into structured triage: priority, category, probable parts, and a draft reply. $0 Demo Mode." />
<meta name="twitter:image" content="https://triage.jmottram-ai.com/og-preview.png" />
<meta name="author" content="Jason Mottram" />
<link rel="canonical" href="https://triage.jmottram-ai.com/" />
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "name": "Service Ticket & Quote Triage AI",
  "url": "https://triage.jmottram-ai.com/",
  "applicationCategory": "BusinessApplication",
  "operatingSystem": "Web",
  "description": "Turns messy service emails, breakdown reports, and parts quote requests into structured triage: priority, category, probable parts, and a draft reply. Built by Jason Mottram on synthetic data.",
  "author": {
    "@type": "Person",
    "name": "Jason Mottram",
    "url": "https://jmottram-ai.com/"
  },
  "offers": {
    "@type": "Offer",
    "price": "0",
    "priceCurrency": "USD"
  }
}
</script>
<style>
:root{--bg:#f4f6f8;--card:#fff;--ink:#17202a;--muted:#5d6b7a;--line:#dde3ea;--brand:#1f4e79;--brand2:#2e75b6;--p1:#b3261e;--p2:#c2640a;--p3:#1f6f43;--p4:#4b5b6b}
*{box-sizing:border-box}
body{margin:0;font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:var(--bg);color:var(--ink)}
header{background:var(--brand);color:#fff;padding:18px 24px;display:flex;align-items:flex-start;justify-content:space-between;gap:12px 16px;flex-wrap:wrap}
.home-link{flex:none;display:inline-block;margin-top:2px;padding:5px 12px;border-radius:999px;border:1px solid rgba(255,255,255,.5);color:#fff;text-decoration:none;font-size:12.5px;font-weight:600;white-space:nowrap}
.home-link:hover,.home-link:focus-visible{background:rgba(255,255,255,.14)}
header h1{margin:0;font-size:20px}
header p{margin:4px 0 0;opacity:.85;font-size:14px}
main{max-width:1200px;margin:0 auto;padding:20px;display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:20px}
@media(max-width:900px){main{grid-template-columns:1fr}}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:16px}
.card h2{margin:0 0 10px;font-size:15px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}
label{font-weight:600;font-size:13px;display:block;margin:10px 0 4px}
textarea,input,select{width:100%;font:inherit;padding:9px 10px;border:1px solid var(--line);border-radius:8px;background:#fff}
textarea{min-height:220px;resize:vertical;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px}
.samples{display:flex;flex-wrap:wrap;gap:6px}
.chip{border:1px solid var(--brand2);background:#eef4fa;color:var(--brand);border-radius:999px;padding:5px 11px;font-size:12.5px;cursor:pointer}
.chip:hover{background:#dfeaf5}
.chip.on{background:var(--brand);color:#fff}
.account-banner{max-width:1200px;margin:16px auto 0;padding:14px 16px;background:#eef4fa;border:1px solid #c5d7ea;border-radius:10px;display:flex;justify-content:space-between;align-items:center;gap:12px 16px;flex-wrap:wrap}
.account-banner .kicker{font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--muted)}
.account-banner .name{font-size:18px;font-weight:700;margin-top:2px}
.account-banner-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.account-banner-actions a,.account-banner-actions button{border:1px solid var(--brand2);background:#fff;color:var(--brand);border-radius:8px;padding:7px 11px;font-size:13px;font-weight:600;text-decoration:none;cursor:pointer}
.account-banner-actions a:hover,.account-banner-actions button:hover{background:#dfeaf5}
.modes{display:flex;gap:8px;margin-bottom:6px}
.modes label{flex:1;border:1px solid var(--line);border-radius:8px;padding:9px 10px;cursor:pointer;font-weight:500;margin:0}
.modes input{width:auto;margin-right:6px}
.modes label.on{border-color:var(--brand2);background:#eef4fa}
.row{display:grid;grid-template-columns:1fr 1fr;gap:10px}
button.primary{margin-top:14px;width:100%;background:var(--brand);color:#fff;border:0;border-radius:8px;padding:12px;font-size:15px;font-weight:600;cursor:pointer}
button.primary:disabled{opacity:.6;cursor:wait}
.muted{color:var(--muted);font-size:12.5px}
.note{background:#fff8e6;border:1px solid #f1d48a;border-radius:8px;padding:8px 10px;font-size:12.5px;margin-top:8px}
.err{background:#fdecea;border:1px solid #f2b8b5;color:#8c1d18;border-radius:8px;padding:10px;margin-bottom:12px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
@media(max-width:600px){.grid,.row{grid-template-columns:1fr}}
.pill{display:inline-block;padding:3px 10px;border-radius:999px;color:#fff;font-weight:700;font-size:13px}
.big{font-size:17px;font-weight:600}
table{width:100%;border-collapse:collapse;font-size:13.5px}
th,td{text-align:left;padding:6px 6px;border-bottom:1px solid var(--line);vertical-align:top}
th{color:var(--muted);font-weight:600;font-size:12px}
pre{background:#0f1720;color:#d6e2f0;padding:12px;border-radius:8px;overflow:auto;font-size:12px;max-height:360px}
.draft{white-space:pre-wrap;background:#f8fafc;border:1px solid var(--line);border-radius:8px;padding:10px}
.toolbar{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px}
.small{border:1px solid var(--line);background:#fff;border-radius:6px;padding:4px 9px;font-size:12px;cursor:pointer}
ul.miss{margin:4px 0 0;padding-left:18px}
footer{max-width:1200px;margin:0 auto;padding:0 20px 24px;color:var(--muted);font-size:12.5px}
[hidden]{display:none!important}
</style>
</head>
<body>
<header>
  <div>
    <h1>Service Ticket &amp; Quote Triage AI</h1>
    <p>Paste a messy service email, breakdown report, or parts quote request. Get priority, category, probable parts, next action, and a draft reply.</p>
  </div>
  <a class="home-link" href="https://jmottram-ai.com" aria-label="Back to jmottram-ai.com home">← jmottram-ai.com</a>
</header>
<div id="accountBanner" class="account-banner" hidden>
  <div>
    <div class="kicker">Account context</div>
    <div class="name" id="accountBannerName"></div>
    <div class="muted" id="accountBannerMeta"></div>
  </div>
  <div class="account-banner-actions">
    <a id="backToMap" href="https://map.jmottram-ai.com">← Back to Territory Map</a>
    <button type="button" id="clearAccountFilter">Clear account filter</button>
  </div>
</div>
<main>
  <section class="card">
    <h2>1 · Input</h2>
    <div class="modes" role="radiogroup" aria-label="Mode">
      <label id="lblDemo" class="on"><input type="radio" name="mode" value="demo" checked>Demo Mode · $0 · no key</label>
      <label id="lblLive"><input type="radio" name="mode" value="live">Live AI · Bring Your Own Key</label>
    </div>
    <div id="byok" hidden>
      <div class="row">
        <div><label for="provider">Provider</label>
          <select id="provider"><option value="openai">OpenAI</option><option value="anthropic">Anthropic</option></select></div>
        <div><label for="model">Model (optional)</label><input id="model" placeholder="provider default" autocomplete="off"></div>
      </div>
      <label for="apiKey">Your API key</label>
      <input id="apiKey" type="password" placeholder="sk-..." autocomplete="off" spellcheck="false">
      <div class="note">Your key stays in this browser tab's memory only. It is sent with each request over HTTPS, used once to call the provider, and never stored or logged by this app. Email addresses and phone numbers in the ticket are redacted before the text goes to the provider.</div>
    </div>
    <label id="sampleLabel">Try a synthetic sample</label>
    <div class="samples" id="samples"></div>
    <label for="text">Ticket text</label>
    <textarea id="text" placeholder="Paste a customer email, breakdown report, or quote request..."></textarea>
    <div class="muted"><span id="count">0</span> / 8000 characters</div>
    <button class="primary" id="run">Triage ticket</button>
  </section>

  <section>
    <div id="error" class="err" hidden></div>
    <div id="empty" class="card muted">Results will appear here. Pick a sample on the left and click <b>Triage ticket</b>.</div>
    <div id="results" hidden>
      <div class="toolbar">
        <div class="muted" id="meta"></div>
        <div><button class="small" id="copyJson">Copy JSON</button> <button class="small" id="toggleJson">Show JSON</button></div>
      </div>
      <div class="grid">
        <div class="card"><h2>Priority</h2><div><span class="pill" id="prio"></span></div><div class="muted" id="prioReason" style="margin-top:6px"></div></div>
        <div class="card"><h2>Category</h2><div class="big" id="cat"></div><div class="muted" id="conf" style="margin-top:6px"></div></div>
      </div>
      <div class="card" style="margin-top:12px"><h2>Equipment &amp; Fault Summary</h2><div id="equip" class="muted"></div><div id="fault" style="margin-top:6px"></div><div id="missingWrap" hidden><div class="muted" style="margin-top:8px"><b>Missing info to collect:</b></div><ul class="miss" id="missing"></ul></div></div>
      <div class="card" style="margin-top:12px"><h2>Probable Parts Needed</h2><div id="parts"></div></div>
      <div class="card" style="margin-top:12px"><h2>Recommended Next Action</h2><div id="action"></div></div>
      <div class="card" style="margin-top:12px"><h2>Ready-to-Send Customer Draft Reply</h2><div class="draft" id="draft"></div><button class="small" id="copyDraft" style="margin-top:8px">Copy reply</button></div>
      <pre id="json" hidden style="margin-top:12px"></pre>
    </div>
  </section>
</main>
<footer>Portfolio demo by Jason Mottram. All tickets, companies, equipment, and part numbers are synthetic. Triage output is a suggestion for a human coordinator to review.</footer>
<script type="application/json" id="account-deep-link">null</script>
<script>
(function(){
  var $ = function(id){ return document.getElementById(id); };
  var samples = [];
  var lastResponse = null;
  var PRIO_COLOR = {P1:'var(--p1)',P2:'var(--p2)',P3:'var(--p3)',P4:'var(--p4)'};

  function mode(){ return document.querySelector('input[name=mode]:checked').value; }
  function syncMode(){
    var m = mode();
    $('byok').hidden = m !== 'live';
    $('lblDemo').classList.toggle('on', m === 'demo');
    $('lblLive').classList.toggle('on', m === 'live');
  }
  Array.prototype.forEach.call(document.querySelectorAll('input[name=mode]'), function(r){ r.addEventListener('change', syncMode); });
  $('text').addEventListener('input', function(){ $('count').textContent = String($('text').value.length); });

  function loadTicket(s, chip){
    $('text').value = s.text;
    $('count').textContent = String(s.text.length);
    Array.prototype.forEach.call($('samples').querySelectorAll('.chip'), function(c){ c.classList.remove('on'); });
    if (chip) chip.classList.add('on');
  }
  function renderChips(list, accountMode){
    samples = list || [];
    var box = $('samples');
    box.innerHTML = '';
    samples.forEach(function(s, i){
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.textContent = s.title;
      b.addEventListener('click', function(){
        if (accountMode) loadTicket(s, b);
        else { $('text').value = s.text; $('count').textContent = String(s.text.length); }
      });
      box.appendChild(b);
      if (accountMode && i === 0) loadTicket(s, b);
    });
  }
  function readAccountDeepLink(){
    var el = $('account-deep-link');
    if (!el) return null;
    try { return JSON.parse(el.textContent || 'null'); } catch (e) { return null; }
  }
  function applyAccountDeepLink(link){
    $('accountBanner').hidden = false;
    $('accountBannerName').textContent = link.accountName || '';
    var n = Number(link.openTickets);
    var countLabel = Number.isFinite(n) ? (n + ' open ticket' + (n === 1 ? '' : 's')) : '';
    $('accountBannerMeta').textContent = countLabel;
    $('sampleLabel').textContent = 'Open tickets for this account';
    $('empty').innerHTML = 'Results will appear here. The first open ticket is loaded on the left; click <b>Triage ticket</b>.';
    renderChips(link.tickets || [], true);
  }
  var accountLink = readAccountDeepLink();
  if (accountLink && accountLink.accountId) {
    applyAccountDeepLink(accountLink);
  } else {
    fetch('/api/samples').then(function(r){ return r.json(); }).then(function(d){
      renderChips(d.samples || [], false);
    });
  }
  $('clearAccountFilter').addEventListener('click', function(){ window.location.href = '/'; });

  function esc(s){ return String(s == null ? '' : s); }
  function showError(msg){ $('error').textContent = msg; $('error').hidden = false; }

  function render(resp){
    lastResponse = resp;
    var r = resp.result;
    $('empty').hidden = true; $('results').hidden = false;
    var meta = resp.meta.mode === 'live' ? ('Live AI · ' + resp.meta.provider) : ('Demo Mode · ' + resp.meta.engine);
    if (resp.meta.matchedSampleId) meta += ' · matched sample: ' + resp.meta.matchedSampleId;
    $('meta').textContent = meta + ' · ' + resp.meta.latencyMs + ' ms';
    $('prio').textContent = r.priority + ' · ' + (resp.priorityLabel || '');
    $('prio').style.background = PRIO_COLOR[r.priority] || '#555';
    $('prioReason').textContent = esc(r.priorityReason);
    $('cat').textContent = r.category;
    $('conf').textContent = 'Confidence: ' + Math.round((r.confidence || 0) * 100) + '%';
    var eq = r.equipment || {};
    var bits = [eq.type, eq.model ? 'Model ' + eq.model : null, eq.unitId ? 'Unit/Serial ' + eq.unitId : null, eq.hours != null ? eq.hours.toLocaleString() + ' hrs' : null].filter(Boolean);
    $('equip').textContent = bits.join(' · ');
    $('fault').textContent = esc(r.faultSummary);
    var miss = r.missingInfo || [];
    $('missingWrap').hidden = !miss.length;
    $('missing').innerHTML = '';
    miss.forEach(function(m){ var li = document.createElement('li'); li.textContent = m; $('missing').appendChild(li); });
    var parts = r.probableParts || [];
    if (!parts.length) { $('parts').innerHTML = '<span class="muted">No parts suggested. Likely a diagnostic or planning item.</span>'; }
    else {
      var t = document.createElement('table');
      t.innerHTML = '<thead><tr><th>Part #</th><th>Description</th><th>Qty</th><th>Notes</th></tr></thead>';
      var tb = document.createElement('tbody');
      parts.forEach(function(p){
        var tr = document.createElement('tr');
        [p.partNumber, p.description, p.quantity, p.notes].forEach(function(v){ var td = document.createElement('td'); td.textContent = esc(v); tr.appendChild(td); });
        tb.appendChild(tr);
      });
      t.appendChild(tb); $('parts').innerHTML = ''; $('parts').appendChild(t);
    }
    $('action').textContent = esc(r.recommendedNextAction);
    $('draft').textContent = esc(r.customerDraftReply);
    $('json').textContent = JSON.stringify(resp, null, 2);
  }

  $('run').addEventListener('click', function(){
    $('error').hidden = true;
    var text = $('text').value.trim();
    if (!text) { showError('Paste or pick a ticket first.'); return; }
    var body = { text: text, mode: mode() };
    if (body.mode === 'live') {
      body.provider = $('provider').value;
      body.model = $('model').value.trim() || undefined;
      var key = $('apiKey').value.trim();
      if (!key) { showError('Enter your API key for Live AI mode, or switch to Demo Mode.'); return; }
      body.apiKey = key;
    }
    $('run').disabled = true; $('run').textContent = 'Triaging...';
    fetch('/api/triage', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      .then(function(res){ return res.json().then(function(d){ return { ok: res.ok, d: d }; }); })
      .then(function(x){ if (!x.ok) showError((x.d && x.d.error && x.d.error.message) || 'Something went wrong.'); else render(x.d); })
      .catch(function(){ showError('Network error. Please try again.'); })
      .then(function(){ $('run').disabled = false; $('run').textContent = 'Triage ticket'; });
  });

  $('toggleJson').addEventListener('click', function(){ var j = $('json'); j.hidden = !j.hidden; this.textContent = j.hidden ? 'Show JSON' : 'Hide JSON'; });
  $('copyJson').addEventListener('click', function(){ if (lastResponse) navigator.clipboard.writeText(JSON.stringify(lastResponse, null, 2)); });
  $('copyDraft').addEventListener('click', function(){ if (lastResponse) navigator.clipboard.writeText(lastResponse.result.customerDraftReply); });
})();
</script>
<!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "53a13737f1c449678388060961bcebe1"}'></script><!-- End Cloudflare Web Analytics -->
</body>
</html>
`;

const ACCOUNT_PAYLOAD_PLACEHOLDER = '<script type="application/json" id="account-deep-link">null</script>';

/** Serves the default UI, or injects a sanitized account deep-link payload when ?account= is present. */
export function renderUiHtml(params: URLSearchParams = new URLSearchParams()): string {
  const payload: AccountDeepLink | null = parseAccountQuery(params);
  if (!payload) return UI_HTML;
  return UI_HTML.replace(ACCOUNT_PAYLOAD_PLACEHOLDER, accountPayloadScript(payload));
}
