import { accountPayloadScript, parseAccountQuery, type AccountDeepLink } from "./account-context.ts";
import { EARLY_QUEUE_JS, prerenderRows } from "./queue-prerender.ts";
import { MAP_ACCOUNTS, buildSeedQueue, openBreakdownFor, queueSeedScript } from "./queue.ts";
import { repairOrderClientScript } from "./repair-order.ts";
import { CRM_LINK_CSS, CRM_LINK_JS, crmContextHtml, withHistoryCrmLinks } from "./crm-link.ts";
import { CUSTOMER_FILTER_CSS, CUSTOMER_FILTER_JS, customerFilterHtml } from "./customer-filter.ts";
import { RO_HISTORY_CSS, RO_HISTORY_JS, historyHtml, historyScript } from "./ro-history.ts";
import { SUITE_BAR_CSS, SUITE_BAR_JS, parseFrom, suiteTopHtml } from "./suite-bar.ts";
import { WHATS_NEW_CSS, WHATS_NEW_JS, whatsNewHtml } from "./whats-new.ts";

/** Single-page static UI, served by the Worker at "/". No build step, no external assets. */
export let UI_HTML = String.raw`<!doctype html>
<html lang="en">
<head>
  <meta name="msvalidate.01" content="C23210A28C02E70D3AB0B0CD5ED18F17" />
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Service Ticket Triage AI | Jason Mottram</title>
<meta name="description" content="Service ticket triage AI: paste a messy breakdown email, service request, or parts quote and get priority, probable parts, next step, and a draft reply." />
<link rel="canonical" href="https://triage.jmottram-ai.com/" />
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='12' fill='%231f4e79'/%3E%3Crect x='3' y='3' width='58' height='58' rx='10' fill='none' stroke='%2338bdf8' stroke-width='3'/%3E%3Ctext x='32' y='42' font-family='Arial,sans-serif' font-size='26' font-weight='700' fill='%23ffffff' text-anchor='middle'%3EJM%3C/text%3E%3C/svg%3E" />
<!-- Open Graph / LinkedIn link preview -->
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Jason Mottram · Applied AI Portfolio" />
<meta property="og:url" content="https://triage.jmottram-ai.com/" />
<meta property="og:title" content="Service Ticket Triage AI | Jason Mottram" />
<meta property="og:description" content="Service ticket triage AI: paste a messy breakdown email, service request, or parts quote and get priority, probable parts, next step, and a draft reply." />
<meta property="og:image" content="https://triage.jmottram-ai.com/og-preview.png" />
<meta property="og:image:type" content="image/png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="Service ticket triage result with priority, probable parts, and a draft reply" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="Service Ticket Triage AI | Jason Mottram" />
<meta name="twitter:description" content="Service ticket triage AI: paste a messy breakdown email, service request, or parts quote and get priority, probable parts, next step, and a draft reply." />
<meta name="twitter:image" content="https://triage.jmottram-ai.com/og-preview.png" />
<meta name="twitter:image:alt" content="Service ticket triage result with priority, probable parts, and a draft reply" />
<meta name="author" content="Jason Mottram" />
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "name": "Service Ticket & Quote Triage AI",
  "url": "https://triage.jmottram-ai.com/",
  "applicationCategory": "BusinessApplication",
  "operatingSystem": "Web",
  "description": "Service ticket triage AI that turns a messy breakdown email, service request, or parts quote into priority, category, probable parts, a next step, and a draft reply. Synthetic data.",
  "author": { "@type": "Person", "@id": "https://jmottram-ai.com/#jason", "name": "Jason Mottram", "url": "https://jmottram-ai.com/" },
  "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" }
}
</script>
<style>
:root{--bg:#f4f6f8;--card:#fff;--ink:#17202a;--muted:#5d6b7a;--line:#dde3ea;--brand:#1f4e79;--brand2:#2e75b6;--p1:#b3261e;--p2:#c2640a;--p3:#1f6f43;--p4:#4b5b6b}
*{box-sizing:border-box}
body{margin:0;font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:var(--bg);color:var(--ink)}
header{background:var(--brand);color:#fff;padding:18px 24px;display:flex;align-items:flex-start;justify-content:space-between;gap:12px 16px;flex-wrap:wrap}
.header-links{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.home-link,.writeup-link{flex:none;display:inline-flex;align-items:center;min-height:44px;padding:8px 14px;border-radius:999px;border:1px solid rgba(255,255,255,.5);color:#fff;text-decoration:none;font-size:12.5px;font-weight:600;white-space:nowrap}
.writeup-link:hover,.writeup-link:focus-visible{background:rgba(255,255,255,.14)}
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
.new-badge{display:inline-block;background:#1f6f43;color:#fff;font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;border-radius:999px;padding:2px 8px;vertical-align:middle}
.ro-card{border:2px solid var(--brand2)}
.ro-card h2{display:flex;align-items:center;gap:8px}
.ro-create-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin-top:12px}
.ro-create-note{flex:1 1 120px;min-width:0;font-size:13.5px;line-height:1.35;font-weight:500;color:var(--ink)}
button.ro-create{flex:none;min-height:46px;margin:0;background:#1f6f43;color:#fff;border:0;border-radius:8px;padding:12px 18px;font-size:15px;font-weight:700;cursor:pointer}
button.ro-create:hover,button.ro-create:focus-visible{background:#185a36}
@media(max-width:600px){.ro-create-row{column-gap:10px}button.ro-create{padding:12px 14px}}
.ro-head{display:flex;justify-content:space-between;align-items:flex-start;gap:8px 12px;flex-wrap:wrap}
.ro-number{font-size:20px;font-weight:800;color:var(--brand)}
.ro-sim{font-size:12px;color:var(--muted)}
.ro-flag{display:inline-block;border-radius:999px;padding:3px 10px;font-size:12.5px;font-weight:700}
.ro-flag.on{background:#fff4d6;color:#7a4b00;border:1px solid #e6b84d}
.ro-flag.off{background:#eef1f4;color:#4b5b6b;border:1px solid var(--line)}
.ro-fields{display:grid;grid-template-columns:1fr 1fr;gap:10px 16px;margin-top:12px}
.ro-fields .k{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}
.ro-fields .full{grid-column:1 / -1}
.ro-stages{list-style:none;margin:14px 0 0;padding:0;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
.ro-stages li{position:relative;text-align:center;font-size:12px;font-weight:600;color:var(--muted);padding-top:22px}
.ro-stages li:before{content:"";position:absolute;top:6px;left:50%;width:14px;height:14px;margin-left:-7px;border-radius:50%;background:#fff;border:2px solid #b8c4d1;z-index:1}
.ro-stages li:after{content:"";position:absolute;top:12px;left:-50%;width:100%;height:3px;background:#dde3ea}
.ro-stages li:first-child:after{display:none}
.ro-stages li.done,.ro-stages li.current{color:var(--brand)}
.ro-stages li.done:before,.ro-stages li.current:before{background:var(--brand2);border-color:var(--brand2)}
.ro-stages li.done:after,.ro-stages li.current:after{background:var(--brand2)}
.ro-stages li.current:before{box-shadow:0 0 0 4px #d6e6f5}
.ro-stage-actions{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:10px}
.ro-lines td:first-child{white-space:nowrap}
.ro-3cs{margin-top:14px;border:1px solid var(--line);border-radius:8px;overflow:hidden}
.ro-3cs-title{padding:7px 12px;background:#eef4fa;color:var(--brand);font-size:12px;font-weight:800;letter-spacing:.04em;text-transform:uppercase}
.ro-c{padding:10px 12px;border-top:1px solid var(--line)}
.ro-c label,.ro-c .k{display:block;margin:0 0 4px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}
.ro-c label span,.ro-c .k span{font-weight:500;text-transform:none;letter-spacing:0}
.ro-complaint{font-weight:600}
.ro-c textarea{min-height:0;resize:vertical;font-family:inherit;font-size:14px;padding:8px 10px}
.ro-c .muted{margin-top:4px}
@media(max-width:600px){.ro-fields{grid-template-columns:1fr}
.ro-stages{grid-template-columns:1fr;gap:0;margin-top:8px}
.ro-stages li{text-align:left;padding:4px 0 4px 28px;font-size:13px}
.ro-stages li:before{top:7px;left:8px;margin-left:0}
.ro-stages li:after{top:-50%;left:14px;width:3px;height:100%}
.parts-table,.parts-table thead,.parts-table tbody,.parts-table tr,.parts-table td{display:block}
.parts-table thead{display:none}
.parts-table tr{border-bottom:1px solid var(--line);padding:6px 0}
.parts-table td{border:0;padding:1px 0}
.parts-table td.pn{font-weight:700;color:var(--brand)}
.parts-table td.qty:before{content:"Qty: ";color:var(--muted)}
.parts-table td.notes{color:var(--muted);font-size:12.5px}
}
.queue-panel{max-width:1200px;margin:16px auto 0;padding:14px 16px;background:#fff;border:1px solid var(--line);border-radius:10px}
.queue-head{display:flex;justify-content:space-between;gap:10px 16px;align-items:flex-start;flex-wrap:wrap}
.queue-head h2{margin:0;font-size:15px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}
.queue-tools{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.queue-tools select{width:auto;padding:6px 8px;font-size:13px}
.queue-list{list-style:none;margin:10px 0 0;padding:0;display:flex;flex-direction:column;gap:6px;max-height:640px;overflow:auto}
#queueList:empty{min-height:640px}
.queue-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 12px;align-items:center;border:1px solid var(--line);border-radius:8px;padding:8px 10px;background:#f8fafc}
.queue-row.on{border-color:var(--brand2);background:#eef4fa;box-shadow:inset 3px 0 0 var(--brand)}
.queue-open{all:unset;cursor:pointer;font-weight:600;color:var(--brand);display:flex;align-items:center;min-height:44px;width:100%}
.queue-open:focus-visible{outline:2px solid var(--brand2);outline-offset:2px}
.queue-sub{font-size:12.5px;color:var(--muted);display:flex;gap:6px 10px;flex-wrap:wrap;align-items:center;margin-top:2px}
.queue-sub a,.queue-map-link{color:var(--brand2);display:inline-flex;align-items:center;min-height:44px;min-width:44px;padding:6px 10px;border-radius:6px}
.queue-sub a:hover,.queue-map-link:hover{background:#e8f0fb}
.queue-side{display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end}
.q-status{font-size:12px;font-weight:700;border-radius:999px;padding:2px 9px;white-space:nowrap;border:1px solid transparent}
.q-new{background:#e8f0fb;color:#1f4e79;border-color:#bcd0ea}
.q-triaged{background:#fff4e0;color:#8a4b00;border-color:#f1d3a3}
.q-wo{background:#e6f4ec;color:#1f6f43;border-color:#b7dcc6}
.q-closed{background:#eceff2;color:#4b5b6b;border-color:#d5dbe1}
.q-wo-parts{background:#fdecea;color:#9b2c1f;border-color:#f2bdb6}
.q-wo-tech{background:#fff4e0;color:#8a4b00;border-color:#f1d3a3}
.q-wo-approval{background:#f1ebfb;color:#5b3a9e;border-color:#d3c4ef}
.q-wo-assigned{background:#e8f0fb;color:#1f4e79;border-color:#bcd0ea}
.q-wo-working{background:#e6f4ec;color:#1f6f43;border-color:#b7dcc6}
.q-wo-done{background:#eceff2;color:#4b5b6b;border-color:#d5dbe1}
.queue-wo-status{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px}
.queue-wo-status label{margin:0;font-weight:700}
.queue-wo-status select{width:auto;padding:6px 8px;font-size:13px}
.queue-kind{font-size:12px;color:var(--muted);white-space:nowrap}
.queue-row .small{padding:3px 8px}
@media(max-width:640px){.queue-row{grid-template-columns:1fr}.queue-side{justify-content:flex-start}}
.header-links{align-items:center}
.home-link.site-emblem-link{flex:none;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;width:48px;height:48px;min-width:48px;min-height:48px;padding:3px;border-radius:50%;border:1.5px solid rgba(255,255,255,.8);background:radial-gradient(circle at 50% 35%,rgba(255,255,255,.26),rgba(255,255,255,.08));box-shadow:0 0 0 3px rgba(255,255,255,.14),0 2px 8px rgba(0,0,0,.25);color:#fff;text-decoration:none;white-space:normal;transition:border-color .15s ease,box-shadow .15s ease,background .15s ease,transform .15s ease}
.home-link.site-emblem-link .site-emblem{display:block;width:40px;height:40px;object-fit:contain}
.home-link.site-emblem-link:hover{background:radial-gradient(circle at 50% 35%,rgba(255,255,255,.42),rgba(255,255,255,.18));border-color:#fff;box-shadow:0 0 0 4px rgba(255,255,255,.32),0 4px 12px rgba(0,0,0,.3);transform:translateY(-1px)}
.home-link.site-emblem-link:active{transform:translateY(0);box-shadow:0 0 0 2px rgba(255,255,255,.4)}
.home-link.site-emblem-link:focus-visible{outline:3px solid #fff;outline-offset:3px;background:rgba(255,255,255,.22)}
.home-link.site-emblem-link.site-emblem-fallback{width:auto;height:auto;max-width:124px;padding:6px 12px;border-radius:14px;font-size:12.5px;font-weight:700;line-height:1.2;text-align:center;color:#fff}
.home-link.site-emblem-link .site-emblem-fallback-text{display:block}
@media(prefers-reduced-motion:reduce){.home-link.site-emblem-link{transition:none}.home-link.site-emblem-link:hover{transform:none}}
header{position:sticky;top:0;z-index:40;box-shadow:0 4px 14px rgba(15,35,60,.18)}
html{scroll-padding-top:calc(var(--site-header-h,0px) + 12px)}
@media(max-width:760px){header{position:relative;padding-top:68px}.brand-lockup{position:fixed;top:0;left:0;right:0;height:60px;z-index:40;display:flex;align-items:center;padding:6px 72px 6px 16px;box-sizing:border-box;background:var(--brand);box-shadow:0 2px 10px rgba(15,35,60,.22)}.brand-lockup h1{font-size:16px;line-height:1.2;min-width:0}.header-links .home-link.site-emblem-link{position:fixed;top:6px;right:12px;z-index:41}html{scroll-padding-top:72px}}
@media(min-width:761px){header{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:start}.brand-lockup{grid-column:1;grid-row:1}.header-intro{grid-column:1;grid-row:2}.header-links{grid-column:2;grid-row:1 / span 2;align-self:center}}
@media(max-width:760px){body:has(.site-emblem-fallback) .brand-lockup{padding-right:146px}body:has(.site-emblem-fallback) .brand-lockup h1{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}}
/*__WHATS_NEW_CSS__*//*__SUITE_CSS__*//*__HISTORY_CSS__*//*__CRM_CSS__*//*__FILTER_CSS__*/
</style>
</head>
<body>
<!--__SUITE_HTML__-->
<header>
  <div class="brand-lockup"><h1>Service Ticket &amp; Quote Triage AI</h1></div>
  <div class="header-intro">
    <p>Paste a messy service email, breakdown report, or parts quote request. Get priority, category, probable parts, next action, and a draft reply.</p>
  </div>
  <div class="header-links"><!--__WHATS_NEW_HTML__--><a class="writeup-link" href="https://jmottram-ai.com/tools/service-ticket-triage/">How this works</a><a class="home-link site-emblem-link" href="https://jmottram-ai.com"><img class="site-emblem" src="https://jmottram-ai.com/brand/site-emblem-dark.svg" alt="Back to jmottram-ai.com home" width="40" height="40" decoding="async"></a></div>
</header>
<div id="accountBanner" class="account-banner" hidden>
  <div>
    <div class="kicker">Account context</div>
    <div class="name" id="accountBannerName"></div>
    <div class="muted" id="accountBannerMeta"></div>
  </div>
  <div class="account-banner-actions">
    <a id="backToMap" href="https://map.jmottram-ai.com/">← Back to Territory Map</a>
    <a id="viewAccountOnMap" href="https://map.jmottram-ai.com/">View account on map</a>
    <button type="button" id="clearAccountFilter">Clear account filter</button>
  </div>
</div>
<section id="queuePanel" class="queue-panel" aria-label="Service queue">
  <div class="queue-head">
    <div>
      <h2 id="queueTitle">Service queue · tickets &amp; work orders</h2>
      <div role="status" class="muted" id="queueSummary"></div>
    </div>
    <div class="queue-tools">
      <!--__FILTER_HTML__-->
      <div class="queue-filter"><label for="queueStatusFilter" style="margin:0">Status</label>
      <select id="queueStatusFilter">
        <option value="open" selected>Open (tickets + work orders)</option>
        <option value="all">All statuses</option>
        <option value="New">New</option>
        <option value="Triaged">Triaged</option>
        <option value="Converted to WO">Converted to WO</option>
        <option value="Closed">Closed</option>
        <optgroup label="Work order status">
          <option value="wo:Waiting for Parts">WO · Waiting for Parts</option>
          <option value="wo:Waiting for Tech">WO · Waiting for Tech</option>
          <option value="wo:Waiting for Approval">WO · Waiting for Approval</option>
          <option value="wo:Tech Assigned">WO · Tech Assigned</option>
          <option value="wo:Tech Working on It">WO · Tech Working on It</option>
          <option value="wo:Completed">WO · Completed</option>
        </optgroup>
      </select></div>
      <button type="button" class="small" id="resetDemoData">Reset demo data</button>
    </div>
  </div>
  <ul class="queue-list" id="queueList"></ul>
  <div class="muted" id="queueNote" style="margin-top:8px;font-size:12.5px">Saved in this browser only (synthetic demo data). A work order is created only when you click Create Work Order.</div>
</section>
<!--__HISTORY_HTML__-->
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
    <!--__CRM_CONTEXT__-->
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
      <div class="card ro-card" id="woCard" style="margin-bottom:12px">
        <h2>Simulated Repair Order <span class="new-badge">New</span></h2>
        <div id="woPrompt">
          <div class="muted">Turn this triaged ticket into a simulated repair order: RO number, account, equipment, the 3 Cs (Complaint, Cause, Correction), lifecycle stages, warranty flag, and parts &amp; labor lines.</div>
          <div class="ro-create-row"><button type="button" class="ro-create" id="createWorkOrder" aria-describedby="createWorkOrderNote">Create Work Order</button><span class="ro-create-note" id="createWorkOrderNote">A work order is never created automatically.</span></div>
        </div>
        <div id="repairOrder" data-ro-created="false" hidden aria-live="polite">
          <div class="ro-head">
            <div><div class="ro-number" id="roNumber"></div><div class="ro-sim">Simulated repair order · synthetic demo data · saved in this browser</div></div>
            <span class="ro-flag" id="roWarranty"></span>
          </div>
          <div class="ro-fields">
            <div><div class="k">Account</div><div id="roAccount"></div></div>
            <div><div class="k">Equipment / Unit</div><div id="roEquip"></div></div>
            <div><div class="k">Priority / Category</div><div id="roPriority"></div></div>
            <div><div class="k">Opened from</div><div id="roSource"></div></div>
          </div>
          <section class="ro-3cs" aria-label="3 Cs: Complaint, Cause, Correction">
            <div class="ro-3cs-title">3 Cs · Complaint / Cause / Correction</div>
            <div class="ro-c">
              <div class="k">Complaint <span>· summarized from the customer's notes</span></div>
              <div class="ro-complaint" id="roComplaint"></div>
              <div class="muted" id="roComplaintSource"></div>
            </div>
            <div class="ro-c">
              <label for="roCause">Cause <span>· technician entry</span></label>
              <textarea id="roCause" rows="2" maxlength="600" placeholder="Technician enters the cause found"></textarea>
            </div>
            <div class="ro-c">
              <label for="roCorrection">Correction <span>· technician entry</span></label>
              <textarea id="roCorrection" rows="2" maxlength="600" placeholder="Technician enters the correction performed"></textarea>
            </div>
          </section>
          <div class="queue-wo-status" id="roWoStatusWrap">
            <label for="roWoStatus">Work order status</label>
            <select id="roWoStatus"></select>
            <span class="muted" id="roWoStatusNote" style="font-size:12.5px">Saved in this browser with the queue.</span>
          </div>
          <div class="k" style="margin-top:14px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)">Lifecycle</div>
          <ol class="ro-stages" id="roStages" aria-label="Repair order lifecycle"></ol>
          <div class="ro-stage-actions">
            <span class="muted" id="roStageLabel"></span>
            <button type="button" class="small" id="roAdvance">Advance stage (simulated)</button>
          </div>
          <div class="k" style="margin-top:14px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)">Simulated Parts &amp; Labor Summary</div>
          <div id="roLines" style="margin-top:4px"></div>
          <div class="muted" style="margin-top:6px">Quantities only. This demo shows no pricing, rates, or totals.</div>
        </div>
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
<script type="application/json" id="queue-seed">null</script>
<!--__HISTORY_DATA__-->
<script>
/*__WHATS_NEW_JS__*/
/*__SUITE_JS__*/
(function(){
  var header = document.querySelector('header');
  if (header) {
    var sync = function(){ document.documentElement.style.setProperty('--site-header-h', header.offsetHeight + 'px'); };
    sync();
    if ('ResizeObserver' in window) new ResizeObserver(sync).observe(header); else window.addEventListener('resize', sync);
  }
  var img = document.querySelector('img.site-emblem');
  if (!img) return;
  var fallback = function(){
    var link = img.closest('a.site-emblem-link');
    if (!link || link.classList.contains('site-emblem-fallback')) return;
    var text = document.createElement('span');
    text.className = 'site-emblem-fallback-text';
    text.textContent = img.getAttribute('alt') || '';
    img.replaceWith(text);
    link.classList.add('site-emblem-fallback');
  };
  img.addEventListener('error', fallback);
  if (img.complete && img.naturalWidth === 0) fallback();
})();
/*__REPAIR_ORDER_LIB__*/
(function(){
  var $ = function(id){ return document.getElementById(id); };
  var samples = [];
  var accountLink = readAccountDeepLink();
  var lastResponse = null;
  var roSession = createRoSession();
  var roTicketText = '';
  var shownRoNumber = null;
  var PRIO_COLOR = {P1:'var(--p1)',P2:'var(--p2)',P3:'var(--p3)',P4:'var(--p4)'};

  function mode(){ return document.querySelector('input[name=mode]:checked').value; }
  function syncMode(){
    var m = mode();
    $('byok').hidden = m !== 'live';
    $('lblDemo').classList.toggle('on', m === 'demo');
    $('lblLive').classList.toggle('on', m === 'live');
  }
  Array.prototype.forEach.call(document.querySelectorAll('input[name=mode]'), function(r){ r.addEventListener('change', syncMode); });
  $('text').addEventListener('input', function(){
    $('count').textContent = String($('text').value.length);
    if (roSession.triaged || roSession.repairOrder) { roSession = reduceRoSession(roSession, { type: 'load', ticketKey: null }); renderRepairOrder(); $('results').hidden = true; $('empty').hidden = false; }
  });

  function loadTicket(s, chip){
    roSession = reduceRoSession(roSession, { type: 'load', ticketKey: s.id || null });
    renderRepairOrder();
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
        else { currentQueueId = null; roSession = reduceRoSession(roSession, { type: 'load', ticketKey: s.id || null }); renderRepairOrder(); $('text').value = s.text; $('count').textContent = String(s.text.length); $('results').hidden = true; $('empty').hidden = false; renderQueue(); }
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
    $('accountBannerMeta').textContent = breakdownLabel(breakdownFor(link.accountId));
    $('backToMap').href = mapUrlFor(link.accountId);
    $('viewAccountOnMap').href = mapUrlFor(link.accountId);
    $('sampleLabel').textContent = 'Open tickets & work orders for this account';
    $('empty').innerHTML = 'Results will appear here. The first open ticket is loaded on the left; click <b>Triage ticket</b>.';
    // Unknown account ids (not on the map): fall back to the generated tickets from the link.
    var known = (seedData.items || []).some(function(it){ return it.accountId === link.accountId; });
    if (!known) {
      (link.tickets || []).forEach(function(t){
        if (!queueStore.added.some(function(a){ return a.id === t.id; }) && !(seedData.items || []).some(function(x){ return x.id === t.id; })) {
          seedData.items.push({ id: t.id, accountId: link.accountId, accountName: link.accountName, title: t.title, channel: t.channel, text: t.text, status: 'New', seeded: true, workOrder: null });
        }
      });
    }
    renderAccountChips();
    var first = samples.filter(function(it){ return it.status !== 'Converted to WO'; })[0] || samples[0];
    if (first) openQueueItem(first.id);
  }
  
  // ---- Service queue: seeded tickets + work orders, with browser-saved changes ----
  var QUEUE_KEY = 'triage-queue-v1';
  var MAP_ORIGIN_URL = 'https://map.jmottram-ai.com';
  var seedData = (function(){ try { return JSON.parse(($('queue-seed') || {}).textContent || 'null') || { accounts: [], items: [] }; } catch (e) { return { accounts: [], items: [] }; } })();
  var queueStore = loadQueueStore();
  var currentQueueId = null;
  var queueAccountId = accountLink && accountLink.accountId ? accountLink.accountId : null;

  function loadQueueStore(){
    try {
      var raw = window.localStorage.getItem(QUEUE_KEY);
      var parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === 'object') return { patches: parsed.patches || {}, added: Array.isArray(parsed.added) ? parsed.added : [] };
    } catch (e) {}
    return { patches: {}, added: [] };
  }
  function saveQueueStore(){
    try { window.localStorage.setItem(QUEUE_KEY, JSON.stringify(queueStore)); } catch (e) {}
  }
  function allQueueItems(){
    var out = (seedData.items || []).map(function(s){
      var p = queueStore.patches[s.id];
      return p ? Object.assign({}, s, p) : s;
    });
    queueStore.added.forEach(function(a){ out.push(a); });
    return out;
  }
  function findQueueItem(id){
    if (!id) return null;
    var all = allQueueItems();
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  }
  function updateQueueItem(id, patch){
    for (var i = 0; i < queueStore.added.length; i++) {
      if (queueStore.added[i].id === id) { queueStore.added[i] = Object.assign({}, queueStore.added[i], patch); saveQueueStore(); return; }
    }
    queueStore.patches[id] = Object.assign({}, queueStore.patches[id] || {}, patch);
    saveQueueStore();
  }
  function isSeeded(id){ return (seedData.items || []).some(function(s){ return s.id === id; }); }
  function mapUrlFor(accountId){ return accountId ? MAP_ORIGIN_URL + '/?account=' + encodeURIComponent(accountId) : MAP_ORIGIN_URL + '/'; }
  function breakdownFor(accountId){
    var tickets = 0, wos = 0;
    allQueueItems().forEach(function(it){
      if (accountId && it.accountId !== accountId) return;
      if (it.status === 'Closed') return;
      if (it.status === 'Converted to WO') wos++; else tickets++;
    });
    return { open: tickets + wos, tickets: tickets, workOrders: wos };
  }
  function breakdownLabel(b){
    return b.open + ' open · ' + b.tickets + ' ticket' + (b.tickets === 1 ? '' : 's') + ' · ' + b.workOrders + ' work order' + (b.workOrders === 1 ? '' : 's');
  }
  function statusClass(st){ return st === 'New' ? 'q-new' : st === 'Triaged' ? 'q-triaged' : st === 'Converted to WO' ? 'q-wo' : 'q-closed'; }
  // Work order statuses: exactly the approved Open Ticket board list; a closed work order is Completed.
  var WO_STATUSES = ['Waiting for Parts', 'Waiting for Tech', 'Waiting for Approval', 'Tech Assigned', 'Tech Working on It'];
  var WO_CLOSED_STATUS = 'Completed';
  var NEW_WO_STATUS = 'Waiting for Approval';
  function isWorkOrderItem(it){ return !!it.workOrder && (it.status === 'Converted to WO' || it.status === 'Closed'); }
  function woStatusOf(it){
    if (!isWorkOrderItem(it)) return null;
    if (it.status === 'Closed') return WO_CLOSED_STATUS;
    var s = it.workOrder.woStatus;
    // Work orders saved before statuses existed (or with an unknown value) show the new-work-order status.
    return WO_STATUSES.indexOf(s) >= 0 ? s : NEW_WO_STATUS;
  }
  function woStatusClass(s){
    return s === 'Waiting for Parts' ? 'q-wo-parts' : s === 'Waiting for Tech' ? 'q-wo-tech' : s === 'Waiting for Approval' ? 'q-wo-approval' : s === 'Tech Assigned' ? 'q-wo-assigned' : s === 'Tech Working on It' ? 'q-wo-working' : 'q-wo-done';
  }
  function queueTitleFor(it){
    if (it.title) return it.title;
    var first = String(it.text || '').split('\n').map(function(l){ return l.trim(); }).filter(Boolean)[0] || 'Ticket';
    return first.length > 70 ? first.slice(0, 67) + '...' : first;
  }

  function renderQueue(){
    var list = $('queueList');
    if (!list) return;
    var filter = $('queueStatusFilter').value;
    var items = allQueueItems().filter(function(it){ return !queueAccountId || it.accountId === queueAccountId; });
    var shown = items.filter(function(it){
      if (filter === 'all') return true;
      if (filter === 'open') return it.status !== 'Closed';
      if (filter.indexOf('wo:') === 0) return isWorkOrderItem(it) && woStatusOf(it) === filter.slice(3);
      return it.status === filter;
    });
    var order = { 'New': 0, 'Triaged': 1, 'Converted to WO': 2, 'Closed': 3 };
    shown.sort(function(a, b){ return (order[a.status] - order[b.status]); });
    var b = breakdownFor(queueAccountId);
    var acct = queueAccountId ? (seedData.accounts || []).filter(function(a){ return a.id === queueAccountId; })[0] : null;
    var acctName = queueAccountId ? ((accountLink && accountLink.accountName) || (acct && acct.name) || queueAccountId) : '';
    $('queueTitle').textContent = queueAccountId ? ('Service queue · ' + acctName) : 'Service queue · tickets & work orders';
    $('queueSummary').textContent = breakdownLabel(b) + (queueAccountId ? ' for this account' : ' across ' + (seedData.accounts || []).length + ' map accounts') + ' · showing ' + shown.length;
    if (queueAccountId) $('accountBannerMeta').textContent = breakdownLabel(b);
    list.innerHTML = '';
    list.style.minHeight = '';
    if (!shown.length) {
      var li0 = document.createElement('li'); li0.className = 'muted'; li0.textContent = 'No items match this view.'; list.appendChild(li0);
    }
    shown.forEach(function(it){
      var li = document.createElement('li');
      li.className = 'queue-row' + (it.id === currentQueueId ? ' on' : '');
      li.setAttribute('data-queue-id', it.id);
      li.setAttribute('data-status', it.status);
      if (isWorkOrderItem(it)) li.setAttribute('data-wo-status', woStatusOf(it));
      li.setAttribute('data-account', it.accountId || '');
      var main = document.createElement('div');
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'queue-open'; btn.textContent = queueTitleFor(it);
      btn.addEventListener('click', function(){ openQueueItem(it.id); });
      main.appendChild(btn);
      var sub = document.createElement('div'); sub.className = 'queue-sub';
      var who = document.createElement('span'); who.textContent = it.accountName || 'Unassigned';
      sub.appendChild(who);
      if (it.accountId) {
        var a = document.createElement('a');
        a.href = mapUrlFor(it.accountId);
        a.textContent = 'View account on map';
        a.className = 'queue-map-link';
        sub.appendChild(a);
      } else if (!queueAccountId && it.accountId === null && seedData.accounts) {
        // unassigned submissions have no map account
      }
      if (it.workOrder && it.workOrder.roNumber) {
        var ro = document.createElement('span');
        ro.textContent = it.workOrder.roNumber + (it.workOrder.stages && it.status !== 'Closed' ? ' · ' + it.workOrder.stages[it.workOrder.stageIndex] : '');
        sub.appendChild(ro);
      }
      main.appendChild(sub);
      li.appendChild(main);
      var side = document.createElement('div'); side.className = 'queue-side';
      var kind = document.createElement('span'); kind.className = 'queue-kind';
      var isWo = isWorkOrderItem(it);
      kind.textContent = isWo ? 'Work order' : 'Ticket';
      var st = document.createElement('span');
      if (isWo) {
        // Work orders show their own status badge instead of "Converted to WO".
        st.className = 'q-status ' + woStatusClass(woStatusOf(it)); st.textContent = woStatusOf(it);
      } else {
        st.className = 'q-status ' + statusClass(it.status); st.textContent = it.status;
      }
      side.appendChild(kind); side.appendChild(st);
      if (it.status !== 'Closed') {
        var close = document.createElement('button');
        close.type = 'button'; close.className = 'small queue-close'; close.textContent = 'Close';
        close.setAttribute('aria-label', 'Close ' + queueTitleFor(it));
        close.addEventListener('click', function(){
          if (isWorkOrderItem(it)) updateQueueItem(it.id, { status: 'Closed', workOrder: Object.assign({}, it.workOrder, { woStatus: WO_CLOSED_STATUS }) });
          else updateQueueItem(it.id, { status: 'Closed' });
          renderQueue(); renderAccountChips();
        });
        side.appendChild(close);
      }
      li.appendChild(side);
      list.appendChild(li);
    });
  }

  function renderAccountChips(){
    if (!queueAccountId) return;
    var open = allQueueItems().filter(function(it){ return it.accountId === queueAccountId && it.status !== 'Closed'; });
    var order = { 'New': 0, 'Triaged': 1, 'Converted to WO': 2 };
    open.sort(function(a, b){ return (order[a.status] - order[b.status]); });
    samples = open;
    var box = $('samples');
    box.innerHTML = '';
    open.forEach(function(it){
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'chip' + (it.id === currentQueueId ? ' on' : '');
      b.setAttribute('data-queue-id', it.id);
      b.setAttribute('data-status', it.status);
      b.textContent = queueTitleFor(it) + (it.status === 'Converted to WO' ? ' · WO · ' + woStatusOf(it) : '');
      b.addEventListener('click', function(){ openQueueItem(it.id); });
      box.appendChild(b);
    });
  }

  function showStoredResult(it){
    if (!it.triage) return false;
    render({ result: it.triage, priorityLabel: '', meta: { mode: 'demo', engine: 'saved in queue', latencyMs: 0 } }, true);
    return true;
  }

  function openQueueItem(id){
    var it = findQueueItem(id);
    if (!it) return;
    currentQueueId = id;
    roTicketText = it.text;
    $('text').value = it.text;
    $('count').textContent = String(it.text.length);
    $('error').hidden = true;
    if (it.status === 'Converted to WO' && it.workOrder) {
      // Viewing a work order that was already created earlier. Nothing new is created.
      if (!showStoredResult(it)) { $('empty').hidden = true; $('results').hidden = false; }
      roSession = { ticketKey: it.id, triaged: true, repairOrder: it.workOrder };
      renderRepairOrder();
    } else if (it.status === 'Triaged' && it.triage) {
      roSession = { ticketKey: it.id, triaged: true, repairOrder: null };
      showStoredResult(it);
      renderRepairOrder();
    } else {
      roSession = reduceRoSession(roSession, { type: 'load', ticketKey: it.id });
      renderRepairOrder();
      $('results').hidden = true; $('empty').hidden = false;
    }
    renderQueue();
    renderAccountChips();
    Array.prototype.forEach.call($('samples').querySelectorAll('.chip'), function(c){ c.classList.toggle('on', c.getAttribute('data-queue-id') === id); });
  }

  function saveTriagedToQueue(resp){
    var text = $('text').value.trim();
    var it = findQueueItem(currentQueueId);
    if (it && it.text !== text) it = null;
    if (!it) {
      var all = allQueueItems();
      for (var i = 0; i < all.length; i++) if (all[i].text === text) { it = all[i]; break; }
    }
    if (it) {
      currentQueueId = it.id;
      if (it.status === 'New') updateQueueItem(it.id, { status: 'Triaged', triage: resp.result });
      else if (it.status === 'Triaged') updateQueueItem(it.id, { triage: resp.result });
      else updateQueueItem(it.id, { triage: resp.result });
    } else {
      var acct = queueAccountId ? (seedData.accounts || []).filter(function(a){ return a.id === queueAccountId; })[0] : null;
      var id = 'submitted-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e6).toString(36);
      queueStore.added.push({
        id: id,
        accountId: queueAccountId,
        accountName: queueAccountId ? ((accountLink && accountLink.accountName) || (acct && acct.name) || queueAccountId) : 'Unassigned submission',
        title: '',
        channel: 'Submitted in triage',
        text: text,
        status: 'Triaged',
        seeded: false,
        workOrder: null,
        triage: resp.result,
        createdAt: new Date().toISOString()
      });
      currentQueueId = id;
      saveQueueStore();
    }
    renderQueue();
    renderAccountChips();
  }

  function saveCreatedWorkOrder(){
    var it = findQueueItem(currentQueueId);
    if (!it || !roSession.repairOrder) return;
    // Newly created work orders start at Waiting for Approval.
    roSession.repairOrder = Object.assign({}, roSession.repairOrder, { woStatus: NEW_WO_STATUS });
    updateQueueItem(it.id, { status: 'Converted to WO', workOrder: roSession.repairOrder });
    renderRepairOrder();
    renderQueue();
    renderAccountChips();
  }

  function saveRoEdits(){
    var it = findQueueItem(currentQueueId);
    if (!it || !roSession.repairOrder || it.status !== 'Converted to WO') return;
    roSession.repairOrder = Object.assign({}, roSession.repairOrder, { cause: $('roCause').value, correction: $('roCorrection').value });
    updateQueueItem(it.id, { workOrder: roSession.repairOrder });
  }

  $('queueStatusFilter').addEventListener('change', function(){ renderQueue(); });
  $('resetDemoData').addEventListener('click', function(){
    try { window.localStorage.removeItem(QUEUE_KEY); } catch (e) {}
    window.location.reload();
  });
  function renderWoStatusControl(ro){
    var sel = $('roWoStatus');
    if (!sel) return;
    var it = findQueueItem(currentQueueId);
    var closed = !!(it && it.status === 'Closed' && it.workOrder);
    var current = closed ? WO_CLOSED_STATUS : (WO_STATUSES.indexOf(ro.woStatus) >= 0 ? ro.woStatus : NEW_WO_STATUS);
    sel.innerHTML = '';
    (closed ? [WO_CLOSED_STATUS] : WO_STATUSES).forEach(function(s){
      var o = document.createElement('option'); o.value = s; o.textContent = s; sel.appendChild(o);
    });
    sel.value = current;
    sel.disabled = closed;
  }
  $('roWoStatus').addEventListener('change', function(){
    var v = $('roWoStatus').value;
    var it = findQueueItem(currentQueueId);
    if (WO_STATUSES.indexOf(v) < 0 || !it || !roSession.repairOrder || it.status !== 'Converted to WO') { renderRepairOrder(); return; }
    roSession.repairOrder = Object.assign({}, roSession.repairOrder, { woStatus: v });
    updateQueueItem(it.id, { workOrder: roSession.repairOrder });
    renderQueue();
    renderAccountChips();
  });
  $('roCause').addEventListener('change', saveRoEdits);
  $('roCorrection').addEventListener('change', saveRoEdits);
  renderQueue();
  if (accountLink && accountLink.accountId) {
    roSession = reduceRoSession(roSession, { type: 'deepLink', ticketKey: accountLink.accountId });
    applyAccountDeepLink(accountLink);
  } else {
    fetch('/api/samples').then(function(r){ return r.json(); }).then(function(d){
      if (!queueAccountId) renderChips(d.samples || [], false);
    });
  }

  function esc(s){ return String(s == null ? '' : s); }
  function showError(msg){ $('error').textContent = msg; $('error').hidden = false; }

  function renderRepairOrder(){
    var ro = roSession.repairOrder;
    var panel = $('repairOrder');
    panel.hidden = !ro;
    panel.setAttribute('data-ro-created', ro ? 'true' : 'false');
    $('woPrompt').hidden = !!ro;
    if (!ro) {
      ['roNumber','roAccount','roEquip','roPriority','roSource','roComplaint','roComplaintSource','roWarranty','roStageLabel'].forEach(function(id){ $(id).textContent = ''; });
      $('roCause').value = ''; $('roCorrection').value = '';
      shownRoNumber = null;
      $('roStages').innerHTML = ''; $('roLines').innerHTML = '';
      return;
    }
    if (shownRoNumber !== ro.roNumber) {
      // New repair order: Cause and Correction start blank for the technician.
      $('roCause').value = ro.cause || '';
      $('roCorrection').value = ro.correction || '';
      shownRoNumber = ro.roNumber;
    }
    $('roNumber').textContent = ro.roNumber;
    $('roAccount').textContent = ro.accountName;
    $('roEquip').textContent = ro.equipment;
    $('roPriority').textContent = (ro.priority ? ro.priority + ' · ' : '') + ro.category;
    $('roSource').textContent = accountLink && accountLink.accountId ? 'Territory Map account link' : 'Triage workspace';
    $('roComplaint').textContent = ro.complaint;
    $('roComplaintSource').textContent = ro.complaintSource === 'live-ai-summary' ? 'Complaint summarized by Live AI from the ticket notes.' : 'Complaint summarized in Demo Mode from the ticket notes.';
    var flag = $('roWarranty');
    flag.textContent = ro.warranty.label;
    flag.className = 'ro-flag ' + (ro.warranty.flagged ? 'on' : 'off');
    var ol = $('roStages'); ol.innerHTML = '';
    ro.stages.forEach(function(name, i){
      var li = document.createElement('li');
      li.textContent = name;
      if (i < ro.stageIndex) li.className = 'done';
      else if (i === ro.stageIndex) { li.className = 'current'; li.setAttribute('aria-current', 'step'); }
      ol.appendChild(li);
    });
    renderWoStatusControl(ro);
    $('roStageLabel').textContent = 'Current stage: ' + ro.stages[ro.stageIndex] + ' (' + (ro.stageIndex + 1) + ' of ' + ro.stages.length + ')';
    $('roAdvance').disabled = ro.stageIndex >= ro.stages.length - 1;
    $('roAdvance').hidden = ro.stageIndex >= ro.stages.length - 1;
    var t = document.createElement('table');
    t.className = 'ro-lines';
    t.innerHTML = '<thead><tr><th>Type</th><th>Description</th><th>Qty</th></tr></thead>';
    var tb = document.createElement('tbody');
    ro.lines.forEach(function(l){
      var tr = document.createElement('tr');
      [l.type, l.description, l.qty].forEach(function(v){ var td = document.createElement('td'); td.textContent = String(v == null ? '' : v); tr.appendChild(td); });
      tb.appendChild(tr);
    });
    t.appendChild(tb); $('roLines').innerHTML = ''; $('roLines').appendChild(t);
  }

  function render(resp, restore){
    lastResponse = resp;
    if (!restore) {
      roTicketText = $('text').value.trim();
      roSession = reduceRoSession(roSession, { type: 'triage', ticketKey: (resp.meta && resp.meta.matchedSampleId) || roSession.ticketKey });
      renderRepairOrder();
      saveTriagedToQueue(resp);
    }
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
      t.className = 'parts-table';
      t.innerHTML = '<thead><tr><th>Part #</th><th>Description</th><th>Qty</th><th>Notes</th></tr></thead>';
      var tb = document.createElement('tbody');
      parts.forEach(function(p){
        var tr = document.createElement('tr');
        [p.partNumber, p.description, p.quantity, p.notes].forEach(function(v, ci){ var td = document.createElement('td'); td.className = ['pn','desc','qty','notes'][ci]; td.textContent = esc(v); tr.appendChild(td); });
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

  // The ONLY path that creates a repair order: an explicit click on "Create Work Order".
  $('createWorkOrder').addEventListener('click', function(){
    if (!lastResponse || !roSession.triaged) return;
    roSession = reduceRoSession(roSession, {
      type: 'clickCreateWorkOrder',
      triage: lastResponse.result,
      context: { accountName: accountLink && accountLink.accountId ? accountLink.accountName : null, ticketText: roTicketText, mode: lastResponse.meta && lastResponse.meta.mode }
    });
    renderRepairOrder();
    if (roSession.repairOrder) { saveCreatedWorkOrder(); $('repairOrder').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
  });
  $('roAdvance').addEventListener('click', function(){
    roSession = reduceRoSession(roSession, { type: 'advanceStage' });
    renderRepairOrder();
    var it = findQueueItem(currentQueueId);
    if (it && roSession.repairOrder && it.status === 'Converted to WO') updateQueueItem(it.id, { workOrder: roSession.repairOrder });
    renderQueue();
  });
/*__HISTORY_JS__*/
/*__CRM_JS__*/
/*__FILTER_JS__*/
})();
</script>
<!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "53a13737f1c449678388060961bcebe1"}'></script><!-- End Cloudflare Web Analytics -->
</body>
</html>
`;

const REPAIR_ORDER_LIB_PLACEHOLDER = "/*__REPAIR_ORDER_LIB__*/";
// Bake the shared repair-order lifecycle into the default UI once, so UI_HTML stays the served default page.
UI_HTML = UI_HTML.replace(REPAIR_ORDER_LIB_PLACEHOLDER, () => repairOrderClientScript());
UI_HTML = UI_HTML.replace("/*__WHATS_NEW_CSS__*/", () => WHATS_NEW_CSS).replace("<!--__WHATS_NEW_HTML__-->", () => whatsNewHtml()).replace("/*__WHATS_NEW_JS__*/", () => WHATS_NEW_JS);
const QUEUE_SEED_PLACEHOLDER = '<script type="application/json" id="queue-seed">null</script>';
UI_HTML = UI_HTML.replace(QUEUE_SEED_PLACEHOLDER, () => queueSeedScript());
// Serve the default queue summary so the header above the list has its final size before the script runs.
{
  const b = openBreakdownFor(buildSeedQueue(), null);
  const summary = b.open + " open · " + b.tickets + (b.tickets === 1 ? " ticket" : " tickets") + " · " + b.workOrders + (b.workOrders === 1 ? " work order" : " work orders") + " across " + MAP_ACCOUNTS.length + " map accounts · showing " + b.open;
  UI_HTML = UI_HTML.replace('<div role="status" class="muted" id="queueSummary"></div>', () => '<div role="status" class="muted" id="queueSummary">' + summary + "</div>");
}
const ACCOUNT_PAYLOAD_PLACEHOLDER = '<script type="application/json" id="account-deep-link">null</script>';

UI_HTML = UI_HTML.replace("/*__HISTORY_CSS__*/", () => RO_HISTORY_CSS).replace("/*__HISTORY_JS__*/", () => RO_HISTORY_JS);
UI_HTML = UI_HTML.replace("/*__CRM_CSS__*/", () => CRM_LINK_CSS).replace("/*__CRM_JS__*/", () => CRM_LINK_JS);
// On phones the fixed 60px emblem bar sits above the suite bar, which then scrolls away under it.
const SUITE_HOST_CSS = "@media(max-width:760px){body{padding-top:60px}header{padding-top:10px}}\n";
UI_HTML = UI_HTML.replace("/*__SUITE_CSS__*/", () => SUITE_BAR_CSS + SUITE_HOST_CSS).replace("/*__SUITE_JS__*/", () => SUITE_BAR_JS);
const withSuite = (html: string, top: string) => html.replace("<!--__SUITE_HTML__-->", () => top.replace('id="suiteTop"', 'id="suiteTop" data-server'));
UI_HTML = UI_HTML.replace("/*__FILTER_CSS__*/", () => CUSTOMER_FILTER_CSS).replace("/*__FILTER_JS__*/", () => CUSTOMER_FILTER_JS).replace("<!--__HISTORY_DATA__-->", () => historyScript());
const UI_TEMPLATE = UI_HTML;
const SEED_ITEMS = buildSeedQueue();
const withHistory = (html: string, p: AccountDeepLink | null) => {
  const accountId = p ? p.accountId : null;
  const countFor = (id: string) => (p && !MAP_ACCOUNTS.some((a) => a.id === id) ? { open: p.tickets.length } : openBreakdownFor(SEED_ITEMS, id));
  return html.replace("<!--__HISTORY_HTML__-->", () => withHistoryCrmLinks(historyHtml(accountId), accountId))
    .replace("<!--__FILTER_HTML__-->", () => customerFilterHtml(p, countFor))
    .replace("<!--__CRM_CONTEXT__-->", () => crmContextHtml(accountId));
};
UI_HTML = withSuite(withHistory(UI_TEMPLATE, null), suiteTopHtml("triage"));

const escHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
function countLabel(b: { open: number; tickets: number; workOrders: number }): string {
  return b.open + " open · " + b.tickets + (b.tickets === 1 ? " ticket" : " tickets") + " · " + b.workOrders + (b.workOrders === 1 ? " work order" : " work orders");
}

/** Serves the account banner and queue heading already filled in, so nothing moves when the script runs. */
function prerenderAccount(html: string, p: AccountDeepLink): string {
  const known = MAP_ACCOUNTS.some((a) => a.id === p.accountId);
  const b = known ? openBreakdownFor(SEED_ITEMS, p.accountId) : { open: p.tickets.length, tickets: p.tickets.length, workOrders: 0 };
  const name = escHtml(p.accountName || "");
  const rows = prerenderRows(known
    ? SEED_ITEMS.filter((i) => i.accountId === p.accountId)
    : p.tickets.map((t) => ({ ...t, accountId: p.accountId, accountName: p.accountName, status: "New" as const, seeded: true, workOrder: null })));
  if (rows) html = html.replace('<ul class="queue-list" id="queueList"></ul>', () => '<ul class="queue-list" id="queueList">' + rows + "</ul>" + EARLY_QUEUE_JS);
  return html
    .replace('<div id="accountBanner" class="account-banner" hidden>', '<div id="accountBanner" class="account-banner">')
    .replace('<div class="name" id="accountBannerName"></div>', () => '<div class="name" id="accountBannerName">' + name + "</div>")
    .replace('<div class="muted" id="accountBannerMeta"></div>', () => '<div class="muted" id="accountBannerMeta">' + countLabel(b) + "</div>")
    .replace('<h2 id="queueTitle">Service queue · tickets &amp; work orders</h2>', () => '<h2 id="queueTitle">Service queue · ' + name + "</h2>")
    .replace(/<div role="status" class="muted" id="queueSummary">[^<]*<\/div>/, () => '<div role="status" class="muted" id="queueSummary">' + countLabel(b) + " for this account · showing " + b.open + "</div>");
}

/** Serves the default UI, or injects a sanitized account deep-link payload when ?account= is present. */
export function renderUiHtml(params: URLSearchParams = new URLSearchParams()): string {
  const payload: AccountDeepLink | null = parseAccountQuery(params);
  const from = parseFrom(params.get("from"), "triage");
  if (!payload) return from ? withSuite(withHistory(UI_TEMPLATE, null), suiteTopHtml("triage", from)) : UI_HTML;
  const known = MAP_ACCOUNTS.some((a) => a.id === payload.accountId) ? payload.accountId : null;
  // Never two back links: the account banner keeps its own for the map, and yields it to Field Sales until dismissed.
  let html = prerenderAccount(withHistory(UI_TEMPLATE, payload), payload);
  html = withSuite(html, suiteTopHtml("triage", from, known, from?.id === "map"));
  if (from?.id === "field-sales") html = html.replace('<a id="backToMap"', '<a hidden data-suite-restore id="backToMap"');
  return html.replace(ACCOUNT_PAYLOAD_PLACEHOLDER, () => accountPayloadScript(payload));
}
