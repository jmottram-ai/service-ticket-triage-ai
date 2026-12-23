# Service Ticket & Quote Triage AI

Turn a messy customer service email, breakdown report, or parts quote request into structured triage: **priority**, **category**, **equipment & fault summary**, **probable parts**, **recommended next action**, and a **ready-to-send customer draft reply**.

**Live demo:** <https://triage.jmottram-ai.com>

Built as a single Cloudflare Worker with a static web UI. **Demo Mode is the default and costs $0 to run**, so anyone can try the live app without an API key. Visitors who want live LLM output can optionally bring their own OpenAI or Anthropic key (BYOK).

> All tickets, companies, people, equipment, and part numbers in this repo are synthetic.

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
| Category | Emergency Breakdown · Parts Quote · Warranty · Preventive Maintenance |
| Equipment & Fault Summary | Equipment type, model, unit/serial, hours, and a short summary of the issue |
| Probable Parts Needed | Synthetic part numbers, descriptions, quantities, and verification notes |
| Recommended Next Action | Internal next step for the coordinator, dispatcher, or parts counter |
| Customer Draft Reply | Professional reply a coordinator can review and send |
| Missing Info | Details to collect before proceeding (serial, hours, site, etc.) |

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

Territory Coverage Map AI can open this workspace already scoped to one synthetic account:

```
https://triage.jmottram-ai.com/?account=heartland-earthworks&accountName=Heartland%20Earthworks&openTickets=9
```

| Parameter | Required | Purpose |
|-----------|----------|---------|
| `account` | Yes | Account slug from the map, e.g. `heartland-earthworks` |
| `accountName` | No | Display name. If omitted, the slug is humanized (`heartland-earthworks` → `Heartland Earthworks`) |
| `openTickets` | No | Open-ticket count shown in the banner. If omitted, the count is derived from the generated tickets |

When `?account=` is present, the UI shows an account context banner with a link back to [Territory Coverage Map AI](https://map.jmottram-ai.com), a **Clear account filter** button, and a deterministic set of synthetic open tickets for that account. The first ticket is pre-loaded so Demo Mode or BYOK Live AI can triage it immediately. Query values are sanitized before display. Without `?account=`, the default five-sample workspace is unchanged.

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
| Standby generator: charging alternator failure alarm | P2 | Emergency Breakdown |
| Excavator boom cylinder seal kit quote, possibly backordered | P3 | Parts Quote |
| Compact track loader final drive: warranty claim inquiry | P3 | Warranty |
| Forklift fleet: preventive maintenance schedule request | P3 | Preventive Maintenance |

## Run locally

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
data/sample-tickets.json  5 synthetic service tickets
tests/triage.test.ts      Unit + HTTP handler tests (provider calls mocked)
tests/account-context.test.ts  Account deep-link parsing, XSS, and default-view tests
wrangler.toml         Cloudflare Worker config
~~~

## Limitations & next steps

- Demo Mode is keyword- and pattern-based. It is predictable and free, but it will miss unusual phrasing that an LLM would catch.
- Part suggestions come from a small synthetic catalog and are meant as a starting point for a human to verify.
- Planned: a small labeled evaluation set that scores Demo Mode and each BYOK model on priority and category accuracy, plus a CSV export of triage results.

## License

MIT © 2026 Jason Mottram
