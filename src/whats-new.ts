/**
 * "What's new" header link: a small "Updated <date>" button that opens a short panel.
 * Self-contained: data, styles, markup and behavior live here so the pattern can be copied to other demos.
 */

// ---- Release notes for this demo. Update this block with each release that changes what visitors can do. ----
export const WHATS_NEW = {
  date: "Dec 30",
  // Add newer release notes above this one, three lines at most.
  notes: [
    "Advancing a repair order stage now updates the work order status, and changing the status updates the stage.",
    "Simulate customer updates on a phone or banner: scheduled, on the way, parts, delay, estimate, complete, plus Approve and canned replies. Nothing is actually sent.",
    "Set a Warranty flag on a ticket or work order, filter for it, and see which open items have gone too long without a customer update.",
  ],
};
// ---- End of release notes. ----

export const WHATS_NEW_HISTORY_URL = "https://jmottram-ai.com/#roadmap";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const WHATS_NEW_CSS = `/* whats-new */
.whats-new{position:relative;flex:none}
.whats-new-btn{display:inline-flex;align-items:center;gap:6px;min-height:28px;margin:0;padding:0 6px;border:0;border-radius:8px;background:none;color:inherit;font:inherit;font-size:12.5px;font-weight:500;white-space:nowrap;text-decoration:underline;text-decoration-color:var(--underline);text-underline-offset:4px;cursor:pointer}
.whats-new-btn::after{content:"";width:6px;height:6px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:translateY(-2px) rotate(45deg)}
.whats-new-btn[aria-expanded="true"]::after{transform:translateY(2px) rotate(-135deg)}
.whats-new-btn:hover,.whats-new-btn[aria-expanded="true"]{background:var(--hover-soft)}
.whats-new-btn:focus-visible{outline:2px solid currentColor;outline-offset:1px}
.whats-new-panel{position:absolute;top:calc(100% + 6px);right:0;z-index:30;box-sizing:border-box;width:340px;max-width:calc(100vw - 24px);padding:14px 16px 8px;background:var(--card);color:var(--text);border:1px solid var(--line-strong);border-radius:var(--radius);box-shadow:var(--shadow);font-size:14px;line-height:1.45;text-align:left}
.whats-new-panel[hidden]{display:none}
.whats-new-title{margin:0 0 8px;font-size:13px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--accent)}
.whats-new-list{margin:0;padding-left:18px}
.whats-new-list li{margin:0 0 8px}
.whats-new-history{display:inline-flex;align-items:center;min-height:44px;color:var(--accent);font-weight:600;text-decoration:underline;text-underline-offset:3px}
.whats-new-history:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
@media(min-width:821px) and (max-width:1180px){.whats-new-panel{left:0;right:auto}}
@media(max-width:820px){.whats-new{position:static}.whats-new-btn{min-height:44px;font-size:13px}.whats-new-panel{left:12px;right:12px;top:var(--whats-new-top,100%);width:auto;max-width:none}}
`;

export function whatsNewHtml(data = WHATS_NEW): string {
  return (
    '<div class="whats-new" id="whatsNew">' +
    '<button type="button" class="whats-new-btn" id="whatsNewBtn" aria-expanded="false" aria-controls="whatsNewPanel">Updated ' + esc(data.date) + "</button>" +
    '<div class="whats-new-panel" id="whatsNewPanel" role="group" aria-labelledby="whatsNewTitle" hidden>' +
    '<div class="whats-new-title" id="whatsNewTitle">What\'s new</div>' +
    '<ul class="whats-new-list">' + data.notes.map((n) => "<li>" + esc(n) + "</li>").join("") + "</ul>" +
    '<a class="whats-new-history" id="whatsNewHistory" href="' + WHATS_NEW_HISTORY_URL + '">See full history</a>' +
    "</div></div>"
  );
}

/** Runs in the browser. A native button already turns Enter and Space into a click. */
export const WHATS_NEW_JS = `(function(){
  var root = document.getElementById('whatsNew');
  if (!root) return;
  var btn = document.getElementById('whatsNewBtn');
  var panel = document.getElementById('whatsNewPanel');
  function setOpen(open){
    panel.hidden = !open;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (!open) return;
    // Keep the button clear of any fixed bar, then anchor the panel just below it on narrow screens.
    var clear = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    var top = btn.getBoundingClientRect().top;
    if (top < clear && window.scrollY > 0 && getComputedStyle(root).position === 'static') window.scrollBy(0, top - clear);
    // On short screens, scroll just enough to bring the whole panel into view.
    var over = panel.getBoundingClientRect().bottom + 12 - window.innerHeight;
    if (over > 0 && getComputedStyle(root).position === 'static') window.scrollBy(0, Math.max(0, Math.min(over, btn.getBoundingClientRect().top - clear)));
    var host = panel.offsetParent;
    if (host && host !== root) root.style.setProperty('--whats-new-top', (btn.getBoundingClientRect().bottom - host.getBoundingClientRect().top + 6) + 'px');
  }
  setOpen(false);
  btn.addEventListener('click', function(){ setOpen(panel.hidden); });
  document.addEventListener('keydown', function(e){
    if (e.key === 'Escape' && !panel.hidden) { setOpen(false); btn.focus(); }
  });
  document.addEventListener('click', function(e){
    if (!panel.hidden && !root.contains(e.target)) setOpen(false);
  });
  root.addEventListener('focusout', function(e){
    if (!panel.hidden && e.relatedTarget && !root.contains(e.relatedTarget)) setOpen(false);
  });
})();`;
