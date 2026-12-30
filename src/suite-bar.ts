/**
 * Shared suite bar and ?from= handoff banner.
 *
 * To reuse in another demo: copy SUITE_APPS, the markup from suiteBarHtml() and handoffHtml(),
 * SUITE_BAR_CSS into its stylesheet and SUITE_BAR_JS into a script file. Put the wrapper
 * <div class="suite-top"> directly before the page header and pass that demo's id as "current".
 * Both bars stay in normal flow and scroll away with the page. The script builds the banner
 * itself when the server did not, so static sites work too.
 */

export interface SuiteApp { id: string; label: string; fullName?: string; url: string; keepsAccount: boolean }

// People is live at people.jmottram-ai.com.
export const PEOPLE_LIVE: boolean = true;
const PEOPLE: SuiteApp = { id: "people", label: "Engagement", fullName: "Employee Engagement", url: "https://people.jmottram-ai.com/", keepsAccount: false };

export const SUITE_APPS: SuiteApp[] = [
  { id: "field-sales", label: "Field Sales", url: "https://map.jmottram-ai.com/", keepsAccount: true },
  { id: "triage", label: "Service Coordinator", url: "https://triage.jmottram-ai.com/", keepsAccount: true },
  { id: "inventory", label: "Inventory", fullName: "Parts Inventory & Controls", url: "https://inventory.jmottram-ai.com/", keepsAccount: false },
];

const MARKETING: SuiteApp = { id: "marketing", label: "Marketing", url: "https://marketing.jmottram-ai.com/", keepsAccount: false };

export function visibleSuiteApps(peopleLive = PEOPLE_LIVE): SuiteApp[] {
  return [...SUITE_APPS, ...(peopleLive ? [PEOPLE] : []), MARKETING];
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const withParam = (url: string, k: string, v: string) => url + (url.includes("?") ? "&" : "?") + k + "=" + encodeURIComponent(v);

/** Only exact, known ids of another demo are accepted. "map" is an older name for Field Sales. */
export function parseFrom(raw: string | null | undefined, current: string, peopleLive = PEOPLE_LIVE): SuiteApp | null {
  const id = raw === "map" ? "field-sales" : raw;
  return visibleSuiteApps(peopleLive).find((a) => a.id === id && a.id !== current) ?? null;
}

const nameAttrs = (a: SuiteApp) => a.fullName ? ' title="' + esc(a.fullName) + '" aria-label="' + esc(a.fullName) + '"' : "";

export function suiteBarHtml(current: string, peopleLive = PEOPLE_LIVE): string {
  return '<nav class="suite-bar" aria-label="Demo suite"><span class="suite-name">Demo suite</span><ul>' +
    visibleSuiteApps(peopleLive).map((a) => a.id === current
      ? '<li><span class="suite-item suite-current" aria-current="page"' + nameAttrs(a) + '>' + a.label + "</span></li>"
      : '<li><a class="suite-item" href="' + esc(withParam(a.url, "from", current)) + '"' + nameAttrs(a) + '>' + a.label + "</a></li>").join("") +
    "</ul></nav>";
}

/** accountId must already be a known id. ownBack: the page already shows its own back link to that demo. */
export function handoffHtml(from: SuiteApp, accountId: string | null, ownBack = false): string {
  const back = accountId && from.keepsAccount ? withParam(from.url, "account", accountId) : from.url;
  return '<div class="suite-handoff" id="suiteHandoff" role="region" aria-label="Handoff" data-from="' + from.id + '">' +
    '<span class="suite-handoff-text">You came here from <strong>' + (from.fullName || from.label) + "</strong></span>" +
    (ownBack ? "" : '<a class="suite-back" href="' + esc(back) + '">← Back to ' + (from.fullName || from.label) + "</a>") +
    '<button type="button" class="suite-dismiss" id="suiteDismiss" aria-label="Dismiss this message">×</button></div>';
}

export function suiteTopHtml(current: string, from: SuiteApp | null = null, accountId: string | null = null, ownBack = false): string {
  return '<div class="suite-top" id="suiteTop" data-current="' + current + '">' + suiteBarHtml(current) + (from ? handoffHtml(from, accountId, ownBack) : "") + "</div>";
}

export const SUITE_BAR_CSS = String.raw`/* suite bar */
.suite-top{position:static;font:500 13px/1.3 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.suite-top *{box-sizing:border-box}
.suite-bar{display:flex;align-items:center;gap:14px;min-height:36px;padding:0 24px;background:#0f2742;color:#c9d8e8}
.suite-name{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#9fb6cf;white-space:nowrap}
.suite-bar ul{display:flex;flex-wrap:wrap;align-items:stretch;margin:0;padding:0;list-style:none}
.suite-bar li{display:flex;margin:0;padding:0}
.suite-bar li+li{border-left:1px solid rgba(255,255,255,.16)}
.suite-item{display:flex;align-items:center;justify-content:center;min-height:36px;padding:0 14px;color:#dbe6f2;text-decoration:none;white-space:nowrap;border-bottom:3px solid transparent;border-top:3px solid transparent}
a.suite-item:hover{background:rgba(255,255,255,.1);color:#fff}
.suite-current{color:#fff;font-weight:700;background:rgba(255,255,255,.12);border-bottom-color:#7cc0ff}
.suite-handoff{display:flex;align-items:center;flex-wrap:wrap;gap:0 16px;min-height:40px;padding:0 12px 0 24px;background:#1d5fa8;color:#fff;border-bottom:1px solid #6aa5e6;font-size:13.5px}
.suite-back{display:inline-flex;align-items:center;min-height:40px;color:#fff;font-weight:700;text-decoration:underline;text-underline-offset:3px;white-space:nowrap}
.suite-dismiss{margin-left:auto;width:40px;height:40px;padding:0;border:0;border-radius:6px;background:none;color:#fff;font:400 22px/1 system-ui,sans-serif;cursor:pointer}
.suite-dismiss:hover{background:rgba(255,255,255,.16)}
.suite-top a:focus-visible,.suite-dismiss:focus-visible{outline:2px solid #fff;outline-offset:-3px}
@media(max-width:820px){.suite-bar{padding:0;min-height:44px}.suite-name{display:none}.suite-bar ul{width:100%;flex-wrap:nowrap}.suite-bar li{flex:1 1 0;min-width:0}.suite-item{flex:1;min-height:44px;min-width:0;padding:0 4px;font-size:12px}.suite-handoff{display:grid;grid-template-columns:minmax(0,1fr) 44px;align-items:center;gap:0 4px;min-height:44px;padding:0 4px 0 16px}.suite-handoff-text{padding:6px 0}.suite-handoff:has(.suite-back) .suite-handoff-text{padding:10px 0 0}.suite-back{grid-row:2;min-height:44px;justify-self:start}.suite-dismiss{grid-column:2;grid-row:1 / span 2;width:44px;height:44px}}
@media(max-width:359px){.suite-item{padding:0 2px;font-size:11px}}
/* Four-demo suite bar */
@media(max-width:820px){.suite-bar li{flex:1 1 auto;min-width:44px}.suite-item{box-sizing:border-box;flex:1 1 auto;min-width:44px;padding:0 2px;font-size:13px}}
@media(max-width:440px){.suite-item{font-size:12px;padding:0 1px;letter-spacing:-.15px}}
@media(max-width:359px){.suite-item{font-size:11px;padding:0;letter-spacing:-.2px}}

/* Five-demo suite bar: keep all links and 44px touch targets available. */
@media(max-width:820px){.suite-bar{padding-left:0;padding-right:0}.suite-bar ul{display:flex;flex-wrap:nowrap;width:100%}.suite-bar li{display:flex;flex:1 1 auto;min-width:44px;box-sizing:border-box}.suite-item{box-sizing:border-box;flex:1 1 auto;min-width:44px;min-height:44px;padding:0 4px;font-size:13px;letter-spacing:normal;white-space:nowrap}}
@media(max-width:560px){.suite-item{font-size:12px;padding:0 1px;letter-spacing:-.15px}}
@media(max-width:359px){.suite-item{font-size:11px;padding:0;letter-spacing:-.3px}}
@media(max-width:379px){
 .suite-bar ul{display:grid;grid-template-columns:repeat(20,minmax(0,1fr))}
 .suite-bar li{min-width:44px}
 .suite-bar li:nth-child(1){grid-column:span 6}
 .suite-bar li:nth-child(2){grid-column:span 9}
 .suite-bar li:nth-child(3){grid-column:span 5}
 .suite-bar li:nth-child(-n+3){border-bottom:1px solid rgba(255,255,255,.16)}
 .suite-bar li:nth-child(4){grid-column:span 10;border-left:0}
 .suite-bar li:nth-child(5){grid-column:span 10}
 .suite-item{padding:0 2px;letter-spacing:normal}
}
`;

const SUITE_BAR_JS_TEMPLATE = String.raw`(function(){
  var top = document.getElementById('suiteTop');
  if (!top) return;
  var APPS = {
    'field-sales': ['Field Sales', 'https://map.jmottram-ai.com/'],
    'triage': ['Service Coordinator', 'https://triage.jmottram-ai.com/'],
    'inventory': ['Parts Inventory & Controls', 'https://inventory.jmottram-ai.com/']__PEOPLE_CLIENT__
  };
  var params = new URLSearchParams(location.search);
  var bar = document.getElementById('suiteHandoff');
  var from = params.get('from');
  if (from === 'map') from = 'field-sales';
  if (!bar && !top.hasAttribute('data-server') && from && Object.prototype.hasOwnProperty.call(APPS, from) && from !== top.getAttribute('data-current')) {
    var app = APPS[from];
    bar = document.createElement('div');
    bar.className = 'suite-handoff'; bar.id = 'suiteHandoff'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Handoff'); bar.setAttribute('data-from', from);
    bar.innerHTML = '<span class="suite-handoff-text">You came here from <strong>' + app[0] + '</strong></span><a class="suite-back" href="' + app[1] + '">← Back to ' + app[0] + '</a><button type="button" class="suite-dismiss" id="suiteDismiss" aria-label="Dismiss this message">×</button>';
    top.appendChild(bar);
  }
  if (!bar) return;
  document.getElementById('suiteDismiss').addEventListener('click', function(){
    bar.remove();
    Array.prototype.forEach.call(document.querySelectorAll('[data-suite-restore]'), function(el){ el.hidden = false; el.removeAttribute('data-suite-restore'); });
    params = new URLSearchParams(location.search);
    params.delete('from');
    var q = params.toString();
    try { history.replaceState(history.state, '', location.pathname + (q ? '?' + q : '') + location.hash); } catch (e) {}
    var next = top.querySelector('a');
    if (next) next.focus({ preventScroll: true });
  });
})();
`;

export const SUITE_BAR_JS = SUITE_BAR_JS_TEMPLATE.replace("__PEOPLE_CLIENT__", () =>
  (PEOPLE_LIVE ? ", 'people': ['Employee Engagement', 'https://people.jmottram-ai.com/']" : "") + ", 'marketing': ['Marketing', 'https://marketing.jmottram-ai.com/']");
