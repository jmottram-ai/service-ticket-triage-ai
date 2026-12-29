/** Shared dark look: design tokens, header, summary tiles and component colors. Loaded after the base styles. */
export const THEME_CSS = String.raw`/* shared look */
:root{--bg:#0a1120;--card:#101a2e;--card2:#0d1627;--line:#1d2a45;--text:#e7eef9;--muted:#8fa3c2;--accent:#38bdf8;--high:#ef4444;--med:#f59e0b;--low:#22c55e;--purple:#a78bfa;--radius:14px;--font:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;--mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
--ink:var(--text);--brand:var(--accent);--brand2:var(--accent);--p1:#c62828;--p2:#a85400;--p3:#1b7a43;--p4:#52627a;
--field:#0a1326;--on-accent:#04121f;--line-strong:#3a4d70;--field-line:#2a3a5a;--glow:#14223f;--selected:#132640;--hover:rgba(56,189,248,.12);--focus:#f8fafc;
--blue-bg:rgba(56,189,248,.12);--blue-line:rgba(56,189,248,.4);--blue-text:#7dd3fc;
--amber-bg:rgba(245,158,11,.12);--amber-line:rgba(245,158,11,.4);--amber-text:#fcd34d;
--green-bg:rgba(34,197,94,.12);--green-line:rgba(34,197,94,.4);--green-text:#86efac;
--red-bg:rgba(239,68,68,.13);--red-line:rgba(239,68,68,.45);--red-text:#fca5a5;
--purple-bg:rgba(167,139,250,.14);--purple-line:rgba(167,139,250,.42);--purple-text:#c4b5fd;
--gray-bg:rgba(143,163,194,.1);--gray-line:rgba(143,163,194,.35);--gray-text:#b6c4da;
--border:1px solid var(--line);--radius-sm:9px;--radius-md:10px;--radius-pill:999px;--gap:14px;--gutter:28px;--page:1460px;--shadow:0 10px 28px rgba(0,0,0,.5);
--emblem:40px;--emblem-hit:48px;--emblem-gap:12px;--emblem-inset:calc((var(--emblem) - var(--emblem-hit)) / 2)}
html{color-scheme:dark}
body{background:radial-gradient(1200px 600px at 20% -10%,var(--glow) 0%,var(--bg) 55%);background-attachment:fixed;color:var(--text);font:14px/1.45 var(--font);-webkit-font-smoothing:antialiased}
a{color:var(--accent)}
a:focus-visible,button:focus-visible,select:focus-visible,input:focus-visible,textarea:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
::placeholder{color:var(--muted);opacity:1}
option,optgroup{background:var(--field);color:var(--text)}
input[type=radio]{accent-color:var(--accent)}
input:-webkit-autofill{-webkit-box-shadow:0 0 0 100px var(--field) inset;-webkit-text-fill-color:var(--text);caret-color:var(--text)}
button:disabled{opacity:.6;cursor:not-allowed}

/* header */
header{position:sticky;top:0;z-index:40;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:10px var(--gutter);border-bottom:var(--border);background:rgba(10,17,32,.85);backdrop-filter:blur(8px);color:var(--text)}
header h1{margin:0;font-size:18px;font-weight:700;letter-spacing:-.01em;min-width:0;overflow-wrap:anywhere}
.header-intro{margin:0;color:var(--muted);font-size:12.5px;overflow-wrap:anywhere}
.header-links{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.badge{display:inline-flex;align-items:center;font-size:12px;font-weight:600;padding:5px 11px;border-radius:var(--radius-pill);border:var(--border);text-decoration:none;color:var(--text);white-space:nowrap}
.badge-demo{background:var(--green-bg);border-color:var(--green-line);color:var(--green-text)}
a.badge:hover{border-color:var(--accent)}
header a.badge:focus-visible{outline:2px solid var(--focus);outline-offset:1px}
.home-link.site-emblem-link{flex:none;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;width:48px;height:48px;min-width:48px;min-height:48px;margin:var(--emblem-inset);padding:3px;border-radius:50%;border:1.5px solid rgba(147,197,253,.7);background:radial-gradient(circle at 50% 35%,rgba(56,189,248,.28),rgba(9,23,46,.92));box-shadow:0 0 0 3px rgba(56,189,248,.14),0 2px 10px rgba(0,0,0,.4);color:#fff;text-decoration:none;white-space:normal;transition:border-color .15s ease,box-shadow .15s ease,background .15s ease,transform .15s ease}
.home-link.site-emblem-link .site-emblem{display:block;width:40px;height:40px;object-fit:contain}
.home-link.site-emblem-link:hover{border-color:#bae6fd;background:radial-gradient(circle at 50% 35%,rgba(56,189,248,.5),rgba(14,60,110,.7));box-shadow:0 0 0 4px rgba(56,189,248,.32),0 4px 14px rgba(0,0,0,.45);transform:translateY(-1px)}
.home-link.site-emblem-link:active{transform:translateY(0);box-shadow:0 0 0 2px rgba(56,189,248,.4)}
.home-link.site-emblem-link:focus-visible{outline:3px solid #f8fafc;outline-offset:3px;border-color:#7dd3fc;box-shadow:0 0 0 3px rgba(56,189,248,.55)}
.home-link.site-emblem-link.site-emblem-fallback{width:auto;height:auto;max-width:124px;margin:0;padding:6px 12px;border-radius:14px;font-size:12.5px;font-weight:700;line-height:1.2;text-align:center;color:#fff}
.home-link.site-emblem-link .site-emblem-fallback-text{display:block}
@media(prefers-reduced-motion:reduce){.home-link.site-emblem-link{transition:none}.home-link.site-emblem-link:hover{transform:none}}
html{scroll-padding-top:calc(var(--site-header-h,0px) + 12px)}
@media(min-width:821px){header{display:grid;grid-template-columns:var(--emblem) minmax(0,1fr) auto;column-gap:var(--emblem-gap);row-gap:0;align-items:center}.brand-lockup{display:contents}.home-link.site-emblem-link{grid-column:1;grid-row:1 / span 2;justify-self:center;align-self:center}header h1{grid-column:2 / span 2;grid-row:1;align-self:end}.header-intro{grid-column:2 / span 2;grid-row:2;align-self:center}.header-links{grid-column:2 / span 2;grid-row:3;justify-self:start;margin-top:4px}header:has(.site-emblem-fallback){grid-template-columns:auto minmax(0,1fr) auto}}
@media(min-width:1181px){.header-intro{grid-column:2}.header-links{grid-column:3;grid-row:2;justify-self:end;margin-top:0}}
@media(max-width:820px){body{padding-top:60px}header{position:relative;flex-direction:column;align-items:flex-start;backdrop-filter:none;-webkit-backdrop-filter:none}.header-intro{margin-top:6px}.brand-lockup{position:fixed;top:0;left:0;right:0;height:60px;z-index:40;display:flex;align-items:center;gap:var(--emblem-gap);padding:6px 14px;box-sizing:border-box;background:var(--bg);border-bottom:var(--border)}.brand-lockup h1{font-size:15px;line-height:1.2}html{scroll-padding-top:72px}}

/* page */
.kpis,.account-banner,.queue-panel,.hist-panel{width:calc(100% - 2 * var(--gutter));max-width:calc(var(--page) - 2 * var(--gutter));margin:var(--gap) auto 0}
main{max-width:var(--page);padding:var(--gap) var(--gutter) 28px;gap:var(--gap)}
main>section{min-width:0}
footer{max-width:var(--page);padding:0 var(--gutter) 24px}
.kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:0}
.kpi{background:var(--card);border:var(--border);border-radius:var(--radius);padding:10px 16px;position:relative;overflow:hidden}
.kpi::before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:var(--accent)}
.kpi.k-wo::before{background:var(--low)}
.kpi.k-parts::before{background:var(--high)}
.kpi.k-approval::before{background:var(--purple)}
.kpi .label{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);font-weight:600}
.kpi .value{font-size:23px;font-weight:700;letter-spacing:-.02em;margin:2px 0 0;font-variant-numeric:tabular-nums}
@media(max-width:820px){.kpis{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:600px){:root{--gutter:14px}.kpi{display:flex;flex-direction:column;justify-content:space-between;padding:10px 12px 10px 14px}.kpi .label{letter-spacing:.04em}}

.card,.queue-panel,.account-banner,.hist-panel{background:var(--card);border:var(--border);border-radius:var(--radius);padding:14px 16px}
.hist-panel{border-top:3px solid var(--line-strong)}
.card h2,.queue-head h2,.hist-head h2{font-size:15.5px;font-weight:700;text-transform:none;letter-spacing:0;color:var(--text)}
.input-intro{margin:-4px 0 12px;color:var(--muted);font-size:13px}
label{font-weight:600}
textarea,input,select{background:var(--field);color:var(--text);border:1px solid var(--field-line);border-radius:var(--radius-sm)}
textarea:focus,input:focus,select:focus{outline:2px solid var(--accent);outline-offset:1px}
textarea{font-family:var(--mono)}
.chip,.account-banner-actions a,.account-banner-actions button,.small,.queue-clear,.hist-choose,.hist-close{background:transparent;color:var(--text);border:1px solid var(--line-strong);border-radius:var(--radius-sm);font-family:inherit}
.chip{border-radius:var(--radius-pill);color:var(--gray-text);border-color:var(--field-line)}
.chip:hover,.account-banner-actions a:hover,.account-banner-actions button:hover,.small:hover,.queue-clear:hover,.hist-choose:hover,.hist-close:hover{border-color:var(--accent);background:var(--hover)}
.chip.on{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}
.modes label{border-radius:var(--radius-md);background:var(--field)}
.modes label.on{border-color:var(--accent);background:var(--selected)}
button.primary{background:var(--accent);color:var(--on-accent);border-radius:var(--radius-md);font-family:inherit;font-weight:700}
button.primary:not(:disabled):hover,button.ro-create:hover{filter:brightness(1.08)}
button.ro-create,.new-badge{background:var(--low);color:#03170b}
button.ro-create{border-radius:var(--radius-md);font-family:inherit}
button.ro-create:hover,button.ro-create:focus-visible{background:var(--low)}
.ro-card{border:1px solid var(--blue-line)}
.note{background:var(--amber-bg);border-color:var(--amber-line);color:var(--text)}
.err{background:var(--red-bg);border-color:var(--red-line);color:var(--red-text)}
pre{background:var(--field);color:var(--text);border:var(--border)}
.draft{background:var(--field);border-radius:var(--radius-sm)}
.ro-flag.on,.q-triaged,.q-wo-tech,.hist-w-on{background:var(--amber-bg);color:var(--amber-text);border-color:var(--amber-line)}
.ro-flag.off,.q-closed,.q-wo-done,.hist-w-off{background:var(--gray-bg);color:var(--gray-text);border-color:var(--gray-line)}
.q-new,.q-wo-assigned{background:var(--blue-bg);color:var(--blue-text);border-color:var(--blue-line)}
.q-wo,.q-wo-working{background:var(--green-bg);color:var(--green-text);border-color:var(--green-line)}
.q-wo-parts{background:var(--red-bg);color:var(--red-text);border-color:var(--red-line)}
.q-wo-approval{background:var(--purple-bg);color:var(--purple-text);border-color:var(--purple-line)}
.ro-stages li:before{background:var(--field);border-color:var(--line-strong)}
.ro-stages li:after{background:var(--line-strong)}
.ro-stages li.current:before{box-shadow:0 0 0 4px var(--blue-line)}
.ro-3cs{background:var(--card2);border-radius:var(--radius-md)}
.ro-3cs-title{background:var(--blue-bg);color:var(--blue-text)}
.queue-row,.hist-row{background:var(--card2);border:var(--border);border-radius:var(--radius-md)}
.queue-row.on,.hist-row.on{border-color:var(--blue-line);background:var(--selected);box-shadow:inset 3px 0 0 var(--accent)}
.queue-open{color:var(--text)}
.queue-open:hover,.queue-row.on .queue-open{color:var(--accent)}
.queue-filter label{font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted)}
.queue-sub a:hover,.queue-map-link:hover,.crm-link:hover,.hist-open:hover{background:var(--hover)}
.crm-context{background:var(--selected);border-color:var(--blue-line);border-radius:var(--radius-md)}
.queue-tools #queueCustomerFilter.on{background:var(--selected);border-color:var(--accent)}
.queue-empty{border-color:var(--line-strong);border-radius:var(--radius-md)}
.hist-no,.hist-detail h3{color:var(--text)}
.hist-detail{background:var(--card);border:1px solid var(--line-strong);border-radius:var(--radius)}
.whats-new-panel{background:var(--card);color:var(--text);border:1px solid var(--line-strong);border-radius:var(--radius);box-shadow:var(--shadow)}
.whats-new-title,.whats-new-history{color:var(--accent)}
.whats-new-history:focus-visible{outline-color:var(--accent)}
@media print{:root{--bg:#fff;--card:#fff;--card2:#fff;--field:#fff;--selected:#fff;--line:#bbb;--line-strong:#888;--field-line:#888;--text:#000;--muted:#444;--accent:#1f4e79;--on-accent:#fff;--low:#1b7a43;--blue-text:#1f4e79;--amber-text:#7a4b00;--green-text:#1f6f43;--red-text:#8c1d18;--purple-text:#5b3a9e;--gray-text:#444}html{color-scheme:light}body,header,.brand-lockup{background:#fff}header,.brand-lockup{position:static}button.ro-create,.new-badge{color:#fff}.queue-list{max-height:none}}
`;
