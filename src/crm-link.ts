/** Link from a ticket, work order or past repair order to the customer's CRM record in Field Sales. */
import { MAP_ACCOUNTS, MAP_ORIGIN } from "./queue.ts";

export const CRM_LINK_LABEL = "Open CRM record";
export const CRM_BASE_URL = MAP_ORIGIN + "/?view=crm&account=";

/** Null when the id is not one of the known customers, so no link is shown. */
export function crmUrlFor(accountId: string | null | undefined): string | null {
  const a = MAP_ACCOUNTS.find((x) => x.id === accountId);
  return a ? CRM_BASE_URL + encodeURIComponent(a.id) + "&from=triage" : null;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function crmLinkHtml(accountId: string | null | undefined): string {
  const a = MAP_ACCOUNTS.find((x) => x.id === accountId);
  if (!a) return "";
  return '<a class="crm-link" href="' + esc(crmUrlFor(a.id)!) + '" aria-label="' + esc(CRM_LINK_LABEL + " for " + a.name) + '">' + CRM_LINK_LABEL + " ↗</a>";
}

export function crmContextHtml(accountId: string | null): string {
  const a = MAP_ACCOUNTS.find((x) => x.id === accountId);
  return a
    ? '<div class="crm-context" id="crmContext"><span id="crmContextName">' + esc(a.name) + "</span>" + crmLinkHtml(a.id) + "</div>"
    : '<div class="crm-context" id="crmContext" hidden><span id="crmContextName"></span></div>';
}

/** Adds the link beside each past repair order's button. */
export function withHistoryCrmLinks(html: string, accountId: string | null): string {
  const link = crmLinkHtml(accountId);
  return link ? html.replace(/(<div class="hist-actions"><button[^>]*>[^<]*<\/button>)/g, (_m, s) => s + link) : html;
}

export const CRM_LINK_CSS = String.raw`/* crm link */
.crm-link{display:inline-flex;align-items:center;min-height:44px;min-width:44px;padding:0 10px;border-radius:6px;color:var(--accent);font-size:13px;font-weight:600;white-space:nowrap}
.queue-sub a.crm-link{font-size:12.5px;padding:6px 10px}
.crm-link:hover{background:var(--hover)}
.crm-link:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
.crm-context{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0 8px;margin-top:12px;padding:0 4px 0 12px;background:var(--selected);border:1px solid var(--blue-line);border-radius:var(--radius-md);font-size:13.5px;font-weight:600}
@media(max-width:760px){.queue-sub:has(.crm-link){gap:0 14px}.queue-sub:has(.crm-link)>span:first-child{flex-basis:100%}.queue-sub a{padding:0}.crm-context{padding:0 12px}.crm-context .crm-link{padding:0}.hist-actions{gap:0 16px}.hist-actions .crm-link{padding:0}}
`;

/** Runs inside the page's main closure. */
export const CRM_LINK_JS = String.raw`(function(){
  function find(id){ return id ? (seedData.accounts || []).filter(function(a){ return a.id === id; })[0] || null : null; }
  function make(a){
    var l = document.createElement('a');
    l.className = 'crm-link';
    l.href = MAP_ORIGIN_URL + '/?view=crm&account=' + encodeURIComponent(a.id) + '&from=triage';
    l.setAttribute('aria-label', 'Open CRM record for ' + a.name);
    l.textContent = 'Open CRM record ↗';
    return l;
  }
  var ctx = $('crmContext');
  function sync(){
    Array.prototype.forEach.call(document.querySelectorAll('#queueList .queue-row'), function(li){
      var a = find(li.getAttribute('data-account'));
      var sub = li.querySelector('.queue-sub');
      if (!a || !sub || sub.querySelector('.crm-link')) return;
      var map = sub.querySelector('.queue-map-link');
      sub.insertBefore(make(a), map ? map.nextSibling : (sub.firstChild ? sub.firstChild.nextSibling : null));
    });
    var it = findQueueItem(currentQueueId);
    var a = it && $('text').value.trim() === String(it.text).trim() ? find(it.accountId) : null;
    var old = ctx.querySelector('.crm-link');
    if (old) old.remove();
    ctx.hidden = !a;
    $('crmContextName').textContent = a ? a.name : '';
    if (a) ctx.appendChild(make(a));
  }
  function syncHistory(){
    var panel = $('roHistory');
    var a = panel && find(panel.getAttribute('data-account'));
    if (!a) return;
    Array.prototype.forEach.call(panel.querySelectorAll('.hist-actions'), function(box){ if (!box.querySelector('.crm-link')) box.appendChild(make(a)); });
  }
  var draw = renderQueue;
  renderQueue = function(){ draw(); sync(); };
  $('text').addEventListener('input', sync);
  document.addEventListener('ro-history-render', syncHistory);
  sync(); syncHistory();
})();
`;
