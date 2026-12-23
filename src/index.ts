/**
 * Cloudflare Worker: serves the static UI and the /api/triage endpoint.
 *
 * POST /api/triage
 *   Demo (default): { "text": "..." }  or  { "text": "...", "mode": "demo" }
 *   BYOK live AI:   { "text": "...", "mode": "live", "provider": "openai" | "anthropic", "apiKey": "..." , "model"?: "..." }
 *
 * BYOK keys are read from the request, used for one upstream call, and never stored or logged.
 */
import {
  SAMPLE_TICKETS,
  MAX_TICKET_CHARS,
  PRIORITY_LABELS,
  PROVIDERS,
  TriageError,
  demoTriage,
  liveTriage,
  matchSample,
  type Provider,
  type TriageMeta,
  type TriageResult,
} from "./triage.ts";
import { renderUiHtml } from "./ui.ts";

const HSTS_HEADER = "max-age=31536000; includeSubDomains";

const SECURITY_HEADERS: Record<string, string> = {
  "strict-transport-security": HSTS_HEADER,
    "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "cache-control": "no-store",
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...SECURITY_HEADERS },
  });
}

function errorResponse(err: unknown): Response {
  if (err instanceof TriageError) return json({ error: { code: err.code, message: err.message } }, err.status);
  return json({ error: { code: "internal_error", message: "Unexpected error while triaging." } }, 500);
}

export interface TriageResponse {
  result: TriageResult;
  priorityLabel: string;
  meta: TriageMeta;
}

/** Core request handling, separated from the Worker entry so tests can call it with a mock fetch. */
export async function handleTriage(request: Request, fetchImpl?: typeof fetch): Promise<Response> {
  const started = Date.now();
  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
    body = parsed as Record<string, unknown>;
  } catch {
    return errorResponse(new TriageError("invalid_json", "Request body must be a JSON object."));
  }

  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text) return errorResponse(new TriageError("empty_text", "Provide ticket text in the 'text' field."));
  if (text.length > MAX_TICKET_CHARS)
    return errorResponse(new TriageError("text_too_long", `Ticket text is limited to ${MAX_TICKET_CHARS} characters.`, 413));

  const mode = body.mode === undefined ? "demo" : body.mode;
  if (mode !== "demo" && mode !== "live")
    return errorResponse(new TriageError("invalid_mode", "mode must be 'demo' or 'live'."));

  if (mode === "demo") {
    const result = demoTriage(text);
    const matchedSampleId = matchSample(text);
    const response: TriageResponse = {
      result,
      priorityLabel: PRIORITY_LABELS[result.priority],
      meta: {
        mode: "demo",
        engine: "deterministic-rules-v1",
        ...(matchedSampleId ? { matchedSampleId } : {}),
        latencyMs: Date.now() - started,
      },
    };
    return json(response);
  }

  const provider = body.provider;
  if (typeof provider !== "string" || !PROVIDERS.includes(provider as Provider))
    return errorResponse(new TriageError("invalid_provider", "provider must be 'openai' or 'anthropic'."));
  const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
  if (!apiKey) return errorResponse(new TriageError("missing_api_key", "Live AI mode requires your own API key.", 401));
  if (apiKey.length > 300 || /\s/.test(apiKey))
    return errorResponse(new TriageError("invalid_api_key_format", "That does not look like a valid API key."));
  const model = typeof body.model === "string" && /^[\w.:-]{1,80}$/.test(body.model.trim()) ? body.model.trim() : undefined;

  try {
    const result = await liveTriage(text, { provider: provider as Provider, apiKey, model, fetchImpl });
    const response: TriageResponse = {
      result,
      priorityLabel: PRIORITY_LABELS[result.priority],
      meta: { mode: "live", engine: "llm-structured-output", provider: provider as Provider, latencyMs: Date.now() - started },
    };
    return json(response);
  } catch (err) {
    return errorResponse(err);
  }
}


const SITEMAP_XML = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://triage.jmottram-ai.com/</loc>
  </url>
</urlset>
`;

const ROBOTS_TXT = `User-agent: *
Allow: /
Sitemap: https://triage.jmottram-ai.com/sitemap.xml
`;

function isLocalhost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

export async function handleRequest(request: Request, fetchImpl?: typeof fetch): Promise<Response> {
  const url = new URL(request.url);
  if (url.protocol === "http:" && !isLocalhost(url.hostname)) {
    const target = new URL(request.url);
    target.protocol = "https:";
    return Response.redirect(target.toString(), 301);
  }
  if (url.pathname === "/sitemap.xml" && (request.method === "GET" || request.method === "HEAD")) {
    return new Response(request.method === "HEAD" ? null : SITEMAP_XML, {
      status: 200,
      headers: {
        "content-type": "application/xml; charset=utf-8",
        "cache-control": "public, max-age=3600",
        "strict-transport-security": HSTS_HEADER,
        "x-content-type-options": "nosniff",
      },
    });
  }
  if (url.pathname === "/robots.txt" && (request.method === "GET" || request.method === "HEAD")) {
    return new Response(request.method === "HEAD" ? null : ROBOTS_TXT, {
      status: 200,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "public, max-age=3600",
        "strict-transport-security": HSTS_HEADER,
        "x-content-type-options": "nosniff",
      },
    });
  }
  if (url.pathname === "/api/triage") {
    if (request.method !== "POST") return json({ error: { code: "method_not_allowed", message: "Use POST." } }, 405);
    return handleTriage(request, fetchImpl);
  }
  if (url.pathname === "/api/samples" && request.method === "GET") return json({ samples: SAMPLE_TICKETS });
  if (url.pathname === "/api/health" && request.method === "GET")
    return json({ ok: true, service: "service-ticket-triage-ai", defaultMode: "demo" });
  if ((url.pathname === "/" || url.pathname === "/index.html") && (request.method === "GET" || request.method === "HEAD")) {
    return new Response(request.method === "HEAD" ? null : renderUiHtml(url.searchParams), {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "x-content-type-options": "nosniff",
        "referrer-policy": "no-referrer",
        "strict-transport-security": HSTS_HEADER,
        "content-security-policy":
          "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline' https://static.cloudflareinsights.com; connect-src 'self' https://cloudflareinsights.com; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      },
    });
  }
  return json({ error: { code: "not_found", message: "Not found." } }, 404);
}

export default {
  fetch(request: Request): Promise<Response> {
    return handleRequest(request);
  },
};
