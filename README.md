# Service Coordinator

Service Coordinator is a service ticket triage demo for equipment parts and service desks. Paste a messy breakdown email, service request, or parts quote and get priority, category, probable parts, a next step, and a draft reply.

**Live demo:** [https://triage.jmottram-ai.com](https://triage.jmottram-ai.com)
**Portfolio:** [https://jmottram-ai.com](https://jmottram-ai.com)
**Write-up:** [How Service Coordinator sorts a request](https://jmottram-ai.com/tools/service-ticket-triage/)

![Service Coordinator result showing priority, probable parts, and a draft reply](docs/demo.gif)

All tickets, companies, equipment, and part numbers are synthetic.

Built as a single Cloudflare Worker with a static web UI. **Demo Mode is the default and costs $0 to run**, so anyone can try the live app without an API key. Visitors who want live LLM output can optionally bring their own OpenAI or Anthropic key (BYOK).

## The problem

In a parts and service operation, inbound requests arrive as messy free text: phone messages typed by a dispatcher, forwarded emails, portal notes. A coordinator has to read each one and decide:

- How urgent is it? Is the machine down, or is this a routine quote?
- What kind of request is it: breakdown, parts quote, warranty, or preventive maintenance?
- Which machine is it, and what is the likely fault?
- Which parts should the technician or counter person have ready?
- What do we tell the customer right now?

That sorting takes time, and it varies by who is on shift. This app does the first pass in seconds and produces a consistent, structured result plus a draft reply, so a human coordinator can review, adjust, and send.

## What it returns

| Field | Values |
|-------|--------|
| Priority | **P1** Critical (machine down / safety) · **P2** High (degraded or at-risk) · **P3** Normal (quote, warranty, scheduled) · **P4** Low (planning) |
| Category | Emergency Breakdown (machine down) · Repair · Parts Quote · Warranty · Preventive Maintenance |
| Equipment & Fault Summary | Equipment type, model, unit/serial, hours, and a short summary of the issue |
| Probable Parts Needed | Synthetic part numbers, descriptions, quantities, and verification notes |
| Recommended Next Action | Internal next step for the coordinator, dispatcher, or parts counter |
| Customer Draft Reply | Professional reply a coordinator can review and send |
| Missing Info | Details to collect before proceeding (serial, hours, site, etc.) |

## Simulated Repair Order view

> HARD REQUIREMENT (Jason): the ticket must NOT auto-create the work order/RO. Loading, triaging, or deep-linking a ticket never creates one. The ticket shows an explicit, clearly labeled "Create Work Order" button; only clicking it creates the RO.

After a ticket is triaged, the results column shows a **Simulated Repair Order** card marked **New**, with a **Create Work Order** button. The landing view also shows a small **New** cue so first-time visitors can find the feature. Clicking the button opens a simulated repair order built in the browser from the triage result:

| Element | What it shows |
|---------|---------------|
| RO number | Deterministic synthetic number, e.g. `RO-286136` |
| Account | The `?account=` account name when opened from Field Sales, otherwise the synthetic customer named in the ticket |
| Equipment / unit | Equipment type, model, unit/serial, and hours from the triage result |
| 3 Cs: Complaint | Filled in only when **Create Work Order** is clicked. A concise one-sentence summary of the customer's ticket notes, not a raw copy. Demo Mode uses a deterministic, zero-cost summarizer; Live AI (BYOK) may supply its summary, with the Demo Mode summarizer as the fallback |
| 3 Cs: Cause | Starts blank; editable field for the technician (kept only for the browser session) |
| 3 Cs: Correction | Starts blank; editable field for the technician (kept only for the browser session) |
| Lifecycle stage tracker | Intake → Estimate → Customer Approval → Scheduled → Invoiced. The tracker is read-only and follows the work order status dropdown and customer approval; changes survive a reload. Intake, Estimate and Customer Approval map to Waiting for Approval; Scheduled maps to Tech Assigned (or Waiting for Tech, Waiting for Parts or Tech Working on It); Invoiced maps to Complete, waiting to close until the work order is closed |
| Work order status | Waiting for Parts, Waiting for Tech, Waiting for Approval, Tech Assigned, Tech Working on It, Complete, waiting to close. Closed work orders are Completed |
| Warranty flag | A **Warranty** toggle on the ticket and the work order. The same flag is kept when a ticket becomes a work order. Queue rows, the open work orders board, filters, and customer history show it |
| Simulated parts & labor summary | One labor line plus the probable parts with quantities |

The repair order follows the industry-standard **3 Cs** structure with clean, separate **Complaint**, **Cause**, and **Correction** fields. The Complaint summary is produced only on the **Create Work Order** click.

The repair order is never created by loading a sample, typing or pasting a ticket, opening a `?account=` deep link, or clicking **Triage ticket**. Loading another ticket, editing the ticket text, or triaging again clears any repair order that was created earlier. Nothing is stored on the server. The summary shows quantities only: no pricing, rates, margins, or totals.

Automated tests in `tests/repair-order.test.ts` cover the lifecycle and drive the real page in headless Chrome to prove that (a) no repair order exists after a ticket loads or is triaged, including through a `?account=` deep link, and (b) a repair order is created only after the **Create Work Order** click. If Chrome is not installed, the browser tests are skipped and the lifecycle tests still run.

## Repair order history

Below the service queue, each of the 26 map customers has three or four past repair orders. Every entry shows the RO number, completion date, unit, the 3 Cs (Complaint, Cause, Correction), a warranty flag and the status **Completed**. **View repair order** opens it in the same repair order detail used for open work, read-only.

- History is synthetic and derived only from the account id, so it is identical on every load. Dates fall before the demo's fixed "today" (December 28, 2026).
- Lines show quantities only. There are no prices, rates, costs or totals.
- History is a separate dataset (`src/ro-history.ts`). It is never added to the queue, saved in the browser, or counted in open totals or status filters.
- History follows the customer chosen in the queue's **Customer** filter. With **All customers** selected it asks you to choose one. An unknown `?account=` id has no history.

## Customer updates (simulated)

Nothing is sent. There is no SMS or email service, no API key, and no `mailto:` or `sms:` link. Messages come from fixed templates, never from a model. Demo Mode and Live AI behave the same.

When a coordinator saves an appointment, clicks **Tech on the way**, moves a work order to Waiting for Parts or Completed, sends an estimate, or clicks **Send customer update (simulated)**, a simulated phone (computer and tablet) or a banner (phones) shows the message with **Simulated · nothing was sent**. The customer preference is Text, Email, or Both. No phone number or email address is collected or shown.

Creating a work order does not send **Estimate ready**. Work orders waiting for approval show **Send estimate for approval**. The estimate message has one **Approve** button. Approving moves the work order to Tech Assigned if a technician is already named, otherwise Waiting for Tech, and logs **Estimate approved by customer (simulated)**. The customer can also pick a canned reply.

Each ticket and its work order share one **Customer updates** list. Open items that have gone 4, 24, or 48 hours without an update show **No customer update in N hours**, with a **Send update** button. Reset clears the log with the rest of the queue.

Jan 4's full appointment setter and open work orders board were not on main. This release adds only the appointment date, time window, technician, and compact open work orders list that the alerts need.

## CRM link

Every ticket, work order and past repair order for one of the 26 known customers has an **Open CRM record** link to `https://map.jmottram-ai.com/?view=crm&account=<id>&from=triage`. The link also appears above the ticket text for the item currently open. Samples, unassigned submissions and unknown account ids get no link.

## Suite bar and handoff banner

A slim bar above the header links the five demos: Field Sales, Service Coordinator, Inventory, Engagement and Marketing. The current demo is marked. Links out to the other demos add `from=triage`.

Arriving with `?from=field-sales` or `?from=inventory` shows a dismissible banner naming that demo, with a link back. The older `?from=map` is also accepted and shown as Field Sales. Any other value is ignored and never written into the page. On an account page only one back link is shown: for Field Sales, the banner's link replaces **← Back to Field Sales** until the banner is dismissed.

Both bars scroll away with the page. The styles, markup and script live in `src/suite-bar.ts`. To reuse them in another demo, copy the markup, `SUITE_BAR_CSS` and `SUITE_BAR_JS` and set that demo's id; without server rendering the script builds the banner itself.

## Customer filter

The **Customer** filter beside the status filter narrows the queue to one of the 26 customers. Customers are listed alphabetically with their open count, and the filter combines with the status filter. **Clear customer** beside the filter returns to **All customers**. It is the only clear control.

The filter and `?account=` share one state. Arriving from the map selects that customer, and changing the filter updates the address without reloading or adding Back-button steps. The summary, repair order history, CRM links and **← Back to Field Sales** follow the selection, and new tickets are filed under it. If nothing matches, the queue says so and offers buttons to widen the view. An unknown but valid account id keeps its existing scoped view and can be cleared; a malformed one falls back to all customers.

## Architecture

~~~mermaid
flowchart LR
    U[Browser UI<br/>static HTML/CSS/JS] -- "POST /api/triage" --> W[Cloudflare Worker<br/>src/index.ts]
    W -- "GET /" --> U
    W -- "GET /api/samples" --> D[(data/sample-tickets.json<br/>5 synthetic tickets)]
    W --> M{mode?}
    M -- "demo (default)" --> R[Deterministic rule + template engine<br/>src/triage.ts]
    M -- "live (BYOK)" --> P[Redact emails / phones]
    P --> O[OpenAI Chat Completions<br/>JSON Schema structured output]
    P --> A[Anthropic Messages<br/>forced tool call = schema]
    R --> V[normalizeResult<br/>validate enums, coerce fields]
    O --> V
    A --> V
    V --> J[Structured triage JSON] --> C[UI result cards]
~~~

The Worker has no database, no KV, and no stored secrets. Both engines return the same schema, so the UI renders Demo and Live results identically.

## Demo Mode vs. BYOK Live AI

| | Demo Mode (default) | Live AI Mode (BYOK) |
|---|---|---|
| API key | None | Visitor's own OpenAI or Anthropic key |
| Cost to the site owner | $0 | $0 (the visitor's key is billed by their provider) |
| Engine | Deterministic rules + templates, tuned on parts/service vocabulary | LLM with schema-constrained structured output |
| Input | 5 pre-loaded synthetic tickets or any custom text | Any custom text |
| Repeatability | Same input always gives the same output | Low temperature, but model-dependent |

**How BYOK keys are handled**

- The key is held only in the browser tab's memory. It is never written to localStorage, cookies, or a server store.
- It is sent per request in the JSON body over HTTPS, used for exactly one upstream call, and then discarded.
- The Worker never logs the key, and it is never included in responses or error messages. A unit test checks that the key is not echoed back.
- Before ticket text is sent to a provider, email addresses and phone numbers are replaced with placeholders such as `[EMAIL_1]` and `[PHONE_1]`.
- Provider error bodies are not passed through to the client.

## API

```http
POST /api/triage
Content-Type: application/json
```

```jsonc
// Demo Mode (default)
{ "text": "Our skid steer is DOWN..." }

// Live AI Mode (BYOK)
{ "text": "...", "mode": "live", "provider": "openai", "apiKey": "sk-...", "model": "optional-model-name" }
```

Other routes: `GET /` (UI) · `GET /api/samples` (the 5 synthetic tickets) · `GET /api/health`

## Territory Coverage Map deep link

Field Sales can open this workspace already scoped to one synthetic account:

```
https://triage.jmottram-ai.com/?account=heartland-earthworks&accountName=Heartland%20Earthworks&openTickets=9
```

| Parameter | Required | Purpose |
|-----------|----------|---------|
| `account` | Yes | Account slug from the map, e.g. `heartland-earthworks` |
| `accountName` | No | Ignored for the 26 known accounts, which always use their full name. For other ids it is the display name. If omitted, the slug is humanized (`heartland-earthworks` → `Heartland Earthworks`) |
| `openTickets` | No | Open-ticket count shown in the banner. If omitted, the count is derived from the generated tickets |

When `?account=` is present, the UI shows an account context banner with a link back to [Field Sales](https://map.jmottram-ai.com), and a deterministic set of synthetic open tickets for that account. The first ticket is pre-loaded so Demo Mode or BYOK Live AI can triage it immediately. Query values are sanitized before display. Without `?account=`, the default five-sample workspace is unchanged.

Errors return `{ "error": { "code": "...", "message": "..." } }` with an appropriate status (400 invalid input, 401 missing/rejected key, 413 text over 8,000 characters, 429 provider rate limit, 502 provider or output problem).

## Sample input / output

**Input** (synthetic phone message):

~~~text
Hi, this is Mike with Red Cedar Contracting. Our skid steer (unit SS-214, about 1,850 hrs) is DOWN at the Cedar Hollow jobsite. The left lift cylinder is leaking hydraulic oil from the rod end, there's a puddle under the machine and the lift arms won't hold. We need someone out today if at all possible, the crew is sitting idle. Please call me back ASAP. thanks
~~~

**Output** (Demo Mode, actual response):

~~~json
{
  "result": {
    "priority": "P1",
    "priorityReason": "Equipment reported down with an active fault or urgent request.",
    "category": "Emergency Breakdown",
    "equipment": { "type": "Skid Steer Loader", "model": null, "unitId": "SS-214", "hours": 1850 },
    "faultSummary": "Skid Steer Loader: Our skid steer (unit SS-214, about 1,850 hrs) is DOWN at the Cedar Hollow jobsite. The left lift cylinder is leaking hydraulic oil from the rod end, there's a puddle under the machine and the lift arms won't hold.",
    "probableParts": [
      { "partNumber": "SK-7781", "description": "Hydraulic cylinder seal kit", "quantity": 1, "notes": "Confirm cylinder bore/rod size from serial" },
      { "partNumber": "HYD-CYL-4410", "description": "Lift/boom cylinder assembly, reman", "quantity": 1, "notes": "Only if rod or barrel is scored" },
      { "partNumber": "HH-2208", "description": "Hydraulic hose assembly", "quantity": 1, "notes": "Match fittings and length on site" },
      { "partNumber": "HOC-0032", "description": "Hydraulic oil, ISO 46 (5 gal)", "quantity": 1, "notes": "Top-off after repair" }
    ],
    "recommendedNextAction": "Dispatch a field technician today. Pre-stage the probable parts on the service truck, confirm site access and contact, and open a work order as machine-down.",
    "customerDraftReply": "Hi Mike,\n\nThanks for letting us know about your skid steer loader. We're treating this as a machine-down priority and are lining up a technician and the likely parts now. Please keep the machine shut down and clear of the leak area until our technician arrives. We'll follow up shortly to confirm an arrival window and site contact.\n\nThank you,\nParts & Service Team",
    "missingInfo": ["Model"],
    "confidence": 0.79
  },
  "priorityLabel": "Critical: machine down / safety",
  "meta": { "mode": "demo", "engine": "deterministic-rules-v1", "matchedSampleId": "skid-steer-hydraulic-leak" }
}
~~~

**Demo Mode results on the five synthetic samples**

| Sample | Priority | Category |
|--------|----------|----------|
| Skid steer: hydraulic lift cylinder leaking, machine down | P1 | Emergency Breakdown |
| Standby generator: charging alternator failure alarm | P2 | Repair |
| Excavator boom cylinder seal kit quote, possibly backordered | P3 | Parts Quote |
| Compact track loader final drive: warranty claim inquiry | P3 | Warranty |
| Forklift fleet: preventive maintenance schedule request | P3 | Preventive Maintenance |

## Run it

Requires Node.js 22.18+ (for running TypeScript tests directly) and npm.

~~~bash
npm install
npm run dev        # http://localhost:8787
npm run typecheck  # tsc --noEmit
npm test           # Node built-in test runner
~~~

## Deploy to Cloudflare

~~~bash
npx wrangler login
npm run deploy
~~~

No environment variables or secrets are needed. The Worker serves the UI and the API together, so it also works on the free `*.workers.dev` subdomain. To publish a live demo from GitHub, connect the repo to Cloudflare Workers Builds.

## Project layout

~~~text
src/index.ts              Worker entry: serves the UI, /api/triage, /api/samples, /api/health
src/triage.ts             Types, synthetic catalog, demo rule engine, live LLM prompt + JSON schema, BYOK calls
src/account-context.ts    Query parsing, sanitization, and deterministic account tickets
src/ui.ts                 Single-page UI (no build step, no external assets)
src/repair-order.ts        Simulated Repair Order lifecycle and content (shared by UI and tests)
src/ro-history.ts         Per-customer read-only repair order history
src/crm-link.ts           Links from tickets and repair orders to the customer's CRM record
src/suite-bar.ts          Shared suite bar and ?from= handoff banner
src/customer-filter.ts    Queue customer filter, shared with the ?account= state
src/wo-lifecycle.ts       Shared mapping between lifecycle stages and work order statuses
src/customer-alerts.ts    Simulated customer-alert templates, triggers, and warnings
src/customer-alerts-ui.ts Phone/banner, log, warranty toggle, and open work orders board
data/sample-tickets.json  5 synthetic service tickets
tests/triage.test.ts      Unit + HTTP handler tests (provider calls mocked)
tests/account-context.test.ts  Account deep-link parsing, XSS, and default-view tests
tests/repair-order.test.ts  Simulated Repair Order lifecycle + headless-browser no-auto-create tests
wrangler.toml         Cloudflare Worker config
~~~

## Limitations & next steps

- Demo Mode is keyword- and pattern-based. It is predictable and free, but it will miss unusual phrasing that an LLM would catch.
- Part suggestions come from a small synthetic catalog and are meant as a starting point for a human to verify.
- Planned: a small labeled evaluation set that scores Demo Mode and each BYOK model on priority and category accuracy, plus a CSV export of triage results.

## License

MIT © 2026 Jason Mottram
