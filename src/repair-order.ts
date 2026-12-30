/**
 * Simulated Repair Order (RO) view for the Service Coordinator demo.
 *
 * HARD REQUIREMENT (Jason): the ticket must NOT auto-create the work order/RO.
 * Loading, triaging, or deep-linking a ticket never creates one. The ticket shows
 * an explicit, clearly labeled "Create Work Order" button; only clicking it creates the RO.
 *
 * The lifecycle below is the single source of truth. The browser runs the exact
 * same functions (serialized into the page), and the tests exercise them directly.
 * Everything is synthetic and computed in the visitor's browser; nothing is stored.
 * No pricing, rates, margins, or totals are shown.
 */

import { applyAdvance, applyStatus, stageForStatus, statusForStage, WO_CLOSED_STATUS } from "./wo-lifecycle.ts";

export const RO_STAGES = ["Intake", "Estimate", "Customer Approval", "Scheduled", "Invoiced"] as const;
export type RoStage = (typeof RO_STAGES)[number];

export interface RoPartInput {
  partNumber?: string | null;
  description?: string | null;
  quantity?: number | null;
}

export interface RoTriageInput {
  priority?: string | null;
  category?: string | null;
  equipment?: { type?: string | null; model?: string | null; unitId?: string | null; hours?: number | null } | null;
  faultSummary?: string | null;
  probableParts?: RoPartInput[] | null;
}

export interface RoContext {
  accountName?: string | null;
  ticketText?: string | null;
  /** "live" when the triage came from Live AI (BYOK); anything else uses the Demo Mode summarizer. */
  mode?: string | null;
}

export interface RoLine {
  type: "Labor" | "Parts";
  description: string;
  qty: string;
}

export interface RepairOrder {
  roNumber: string;
  accountName: string;
  equipment: string;
  /** 3 Cs: Complaint is a concise summary of the customer's notes, filled only when the RO is created. */
  complaint: string;
  complaintSource: "demo-summary" | "live-ai-summary";
  /** 3 Cs: Cause and Correction start blank for the technician to fill in (session-only). */
  cause: string;
  correction: string;
  priority: string;
  category: string;
  warranty: { flagged: boolean; label: string };
  stageIndex: number;
  stages: string[];
  lines: RoLine[];
  simulated: true;
  woStatus?: string;
}

export interface RoSession {
  ticketKey: string | null;
  triaged: boolean;
  repairOrder: RepairOrder | null;
}

export type RoEvent =
  | { type: "load"; ticketKey?: string | null }
  | { type: "deepLink"; ticketKey?: string | null }
  | { type: "triage"; ticketKey?: string | null }
  | { type: "clickCreateWorkOrder"; triage?: RoTriageInput | null; context?: RoContext | null }
  | { type: "advanceStage" }
  | { type: "setWoStatus"; status?: string | null }
  | { type: "reset" };

export const RO_CREATE_BUTTON_LABEL = "Create Work Order";

export function createRoSession(): RoSession {
  return { ticketKey: null, triaged: false, repairOrder: null };
}

function roHash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function clean(value: unknown, max: number): string {
  if (value == null) return "";
  return String(value).replace(/\s+/g, " ").trim().slice(0, max);
}

/** Best-effort synthetic account name from ticket text, used only when no ?account= deep link is present. */
export function guessAccountName(ticketText: string | null | undefined): string | null {
  const text = clean(ticketText, 8000);
  if (!text) return null;
  const patterns = [
    /\bwith\s+([A-Z][\w&'-]*(?:\s+[A-Z][\w&'-]*){0,4})/,
    /[-–,]\s*([A-Z][\w&'-]*(?:\s+[A-Z][\w&'-]*){1,4})\s*$/m,
    /\bat the\s+([A-Z][\w&'-]*(?:\s+[A-Z][\w&'-]*){0,4})\s+(?:facility|shop|site|yard|plant|warehouse)/,
  ];
  for (const re of patterns) {
    const m = re.exec(text);
    if (m && m[1]) {
      const name = m[1].replace(/[.,]+$/, "").trim();
      if (name.length >= 3 && !/^(Thanks|Regards|Hi|Hello|Please)$/i.test(name)) return name.slice(0, 80);
    }
  }
  return null;
}


// ---------------------------------------------------------------------------
// 3 Cs: Complaint summarizer (deterministic, zero-cost Demo Mode)
// ---------------------------------------------------------------------------

const COMPLAINT_MAX = 130;

const C_SIGNOFF_LINE = /^(thanks|thank you|thx|regards|best regards|best|cheers|sincerely)[,.!]?(\s.*)?$/i;
const C_DROP_SENTENCE =
  /^(hi|hello|hey|hi there|good (morning|afternoon|evening)|subject\b.*|to whom it may concern|dear\b.*|thanks|thank you|thx|regards|best|cheers|please call.*|pls call.*)$/i;

function cNorm(s: string): string {
  return clean(s, 20000).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function cSplitSentences(text: string): string[] {
  return String(text || "")
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l && !C_SIGNOFF_LINE.test(l))
    .join(" ")
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function cStripLead(s: string): string {
  let out = s.trim();
  out = out.replace(/^(hi|hello|hey|hi there|good (morning|afternoon|evening))\s*[,!.]?\s*/i, "");
  out = out.replace(/^there,\s*/i, "");
  out = out.replace(/^(this is|my name is)\s+[^,.]{1,40}?(?:\s+(?:with|from|at)\s+[^,.]{1,60})?[,.]\s*/i, "");
  out = out.replace(/^subject:\s*/i, "");
  out = out.replace(/^hello service team,?\s*/i, "");
  return out.trim();
}

const C_STRONG: [RegExp, number][] = [
  [/leak/i, 6],
  [/\bis down\b|\bdown at\b|machine[- ]down/i, 5],
  [/grind/i, 6],
  [/alarm/i, 5],
  [/fail/i, 5],
  [/overheat|running hot|runs hot/i, 6],
  [/won't hold|wont hold|won't start|wont start|won't move/i, 4],
  [/pulls? to the/i, 4],
  [/noise/i, 3],
  [/smoke|stall|broken|dead battery|no start/i, 4],
  [/voltage dropped|dropped to/i, 3],
  [/looking for/i, 5],
  [/preventive maintenance|\bpm\b|maintenance schedule/i, 5],
  [/backorder/i, 2],
  [/warranty/i, 1],
];
const C_WEAK: [RegExp, number][] = [
  [/worried/i, -6],
  [/not currently needed/i, -6],
  [/last time we ordered/i, -5],
  [/not 100%/i, -3],
  [/^(we need|please|can |could |need quote|need a)/i, -5],
  [/call me back/i, -6],
  [/prefer/i, -2],
  [/purchased/i, -2],
];

function cScore(s: string, i: number): number {
  let score = 0;
  for (const [re, w] of C_STRONG) if (re.test(s)) score += w;
  for (const [re, w] of C_WEAK) if (re.test(s)) score += w;
  return score - i * 0.05;
}

/** Complaint text never carries pricing language (demo shows no pricing). */
function cNeutralizePricing(s: string): string {
  return s
    .replace(/\b(?:a )?price and availability on\b/gi, "availability on")
    .replace(/,?\s*and pricing for\b/gi, " for")
    .replace(/\bpricing\b/gi, "details")
    .replace(/\bprices?\b/gi, "quote")
    .replace(/\$\s?\d[\d,.]*/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function cTrimClauses(s: string, max: number): string {
  let out = s.replace(/[.!?]+$/, "").trim();
  out = out.replace(/[,;]?\s+(?:and\s+)?(?:we need|please|pls|can (?:you|a technician)|could you|need quote|also heard)\b.*$/i, "").trim();
  out = out.replace(/[,;]?\s+(?:but|and|or)$/i, "").trim();
  if (out.length <= max) return out;
  // Split on clause boundaries, but not on commas inside parentheses.
  const parts = out.replace(/\(([^)]*)\)/g, (m) => m.replace(/,\s+/g, ",\u0001")).split(/,\s+|;\s+/).map((p) => p.replace(/,\u0001/g, ", "));
  let acc = "";
  for (const p of parts) {
    const next = acc ? acc + ", " + p : p;
    if (next.length > max) break;
    acc = next;
  }
  if (acc.length >= 28) return acc.replace(/[,;]?\s+(?:but|and|or)$/i, "").trim();
  const cut = out.slice(0, max);
  return cut.slice(0, Math.max(cut.lastIndexOf(" "), 24)).replace(/[,;]?\s+(?:but|and|or)$/i, "").trim();
}

function cFinish(pick: string, raw: string): string {
  let out = pick.replace(/^[,;:\s]+|[\s,;:]+$/g, "");
  if (!out) out = "Customer reported an equipment issue";
  out = out.charAt(0).toUpperCase() + out.slice(1);
  if (!/[.!?]$/.test(out)) out += ".";
  const rawN = cNorm(raw);
  if (cNorm(out) === rawN || out.length >= raw.length) {
    // Notes were already one short line: condense instead of copying.
    let shorter = out.replace(/^(The|A|An|Our|My)\s+/i, "");
    if (shorter !== out) shorter = shorter.charAt(0).toUpperCase() + shorter.slice(1);
    if (cNorm(shorter) === rawN || shorter.length >= raw.length) {
      const words = out.replace(/[.!?]+$/, "").split(/\s+/);
      shorter = words.length >= 3 ? words.slice(0, words.length - 1).join(" ") + "." : "Issue reported.";
    }
    if (cNorm(shorter) === rawN || shorter.length >= raw.length) shorter = "Issue reported.";
    if (shorter.length >= raw.length) shorter = raw.slice(0, Math.max(1, raw.length - 1));
    out = shorter;
  }
  return out;
}

/**
 * Deterministic Demo Mode summarizer: picks the key symptom (or request) sentence from the
 * customer's ticket notes and trims it to one short sentence. Never returns the raw notes.
 */
export function summarizeComplaintDemo(ticketText: string | null | undefined): string {
  const raw = clean(ticketText, 8000);
  if (!raw) return "Customer reported an equipment issue.";
  const sentences = cSplitSentences(ticketText || "")
    .map(cStripLead)
    .filter((s) => {
      const bare = s.replace(/[.!?]+$/, "").trim();
      return bare.length > 8 && !C_DROP_SENTENCE.test(bare);
    });
  let best = "";
  let bestScore = -Infinity;
  sentences.forEach((s, i) => {
    const score = cScore(s, i);
    if (score > bestScore) {
      bestScore = score;
      best = s;
    }
  });
  const pick = cNeutralizePricing(cTrimClauses(best || sentences[0] || raw, COMPLAINT_MAX));
  return cFinish(pick, raw);
}

/**
 * Complaint for the RO. Demo Mode always uses the deterministic summarizer. When the triage came
 * from Live AI, its fault summary may be used if it condenses to one short sentence that is shorter
 * than, and different from, the raw notes; otherwise the deterministic summarizer is the fallback.
 */
export function resolveComplaint(
  ticketText: string | null | undefined,
  triage: RoTriageInput | null | undefined,
  mode: string | null | undefined,
): { complaint: string; source: "demo-summary" | "live-ai-summary" } {
  const raw = clean(ticketText, 8000);
  if (mode === "live" && raw) {
    const live = clean(triage && triage.faultSummary, 2000);
    // A live summary that is just the raw notes is not a summary: fall back to Demo Mode.
    if (live && cNorm(live) !== cNorm(raw)) {
      const first = cSplitSentences(live).map(cStripLead).filter((s) => s.replace(/[.!?]+$/, "").trim().length > 8)[0] || "";
      const candidate = cFinish(cNeutralizePricing(cTrimClauses(first, COMPLAINT_MAX)), raw);
      const usable =
        candidate.length > 0 &&
        candidate.length < raw.length &&
        cNorm(candidate) !== cNorm(raw) &&
        candidate !== "Issue reported." &&
        !/\$|price|margin|rate|total/i.test(candidate);
      if (usable) return { complaint: candidate, source: "live-ai-summary" };
    }
  }
  return { complaint: summarizeComplaintDemo(raw), source: "demo-summary" };
}

export function buildRepairOrder(triage: RoTriageInput | null | undefined, context: RoContext | null | undefined): RepairOrder {
  const t: RoTriageInput = triage || {};
  const ctx: RoContext = context || {};
  const ticketText = clean(ctx.ticketText, 8000);
  const eq = t.equipment || {};
  const eqBits: string[] = [];
  if (eq.type) eqBits.push(clean(eq.type, 80));
  if (eq.model) eqBits.push("Model " + clean(eq.model, 40));
  if (eq.unitId) eqBits.push("Unit " + clean(eq.unitId, 40));
  if (eq.hours != null && isFinite(Number(eq.hours))) eqBits.push(Number(eq.hours).toLocaleString("en-US") + " hrs");

  const linkedAccount = clean(ctx.accountName, 80);
  const accountName = linkedAccount || guessAccountName(ticketText) || "Walk-in customer (synthetic)";

  const category = clean(t.category, 60) || "Uncategorized";
  const warrantyFlagged = category === "Warranty" || /warrant/i.test(ticketText) || /warrant/i.test(clean(t.faultSummary, 2000));

  const seed = roHash(ticketText + "|" + accountName);
  const roNumber = "RO-" + String(100000 + (seed % 900000));

  const lines: RoLine[] = [];
  const laborByCategory: Record<string, string> = {
    "Emergency Breakdown": "Field diagnosis and repair labor (simulated)",
    "Parts Quote": "Parts research and quote preparation (simulated)",
    Warranty: "Warranty inspection and documentation (simulated)",
    "Preventive Maintenance": "Scheduled preventive maintenance labor (simulated)",
  };
  lines.push({ type: "Labor", description: laborByCategory[category] || "Service labor (simulated)", qty: "1 job" });
  const parts = Array.isArray(t.probableParts) ? t.probableParts.slice(0, 6) : [];
  for (const p of parts) {
    const pn = clean(p && p.partNumber, 40);
    const desc = clean(p && p.description, 120) || "Part";
    const q = p && p.quantity != null && isFinite(Number(p.quantity)) && Number(p.quantity) > 0 ? Number(p.quantity) : 1;
    lines.push({ type: "Parts", description: (pn ? pn + " · " : "") + desc, qty: String(q) });
  }

  return {
    roNumber,
    accountName,
    equipment: eqBits.join(" · ") || "Equipment not specified",
    ...(() => {
    const c = resolveComplaint(ctx.ticketText, t, ctx.mode);
    return { complaint: c.complaint, complaintSource: c.source };
  })(),
    cause: "",
    correction: "",
    priority: clean(t.priority, 4),
    category,
    warranty: {
      flagged: warrantyFlagged,
      label: warrantyFlagged ? "Warranty flag: review coverage before billing" : "Warranty flag: none detected",
    },
    stageIndex: 0,
    stages: RO_STAGES.slice(),
    lines,
    simulated: true,
    woStatus: "Waiting for Approval",
  };
}

/**
 * Pure lifecycle reducer. Only the "clickCreateWorkOrder" event can create a repair order,
 * and only when the current ticket has been triaged.
 */
export function reduceRoSession(session: RoSession | null | undefined, event: RoEvent): RoSession {
  const s: RoSession = session || createRoSession();
  switch (event.type) {
    case "load":
    case "deepLink":
      return { ticketKey: event.ticketKey == null ? null : String(event.ticketKey), triaged: false, repairOrder: null };
    case "triage":
      return { ticketKey: event.ticketKey == null ? s.ticketKey : String(event.ticketKey), triaged: true, repairOrder: null };
    case "clickCreateWorkOrder":
      if (!s.triaged || s.repairOrder) return s;
      return { ticketKey: s.ticketKey, triaged: true, repairOrder: buildRepairOrder(event.triage, event.context) };
    case "advanceStage": {
      if (!s.repairOrder) return s;
      const synced = applyAdvance(s.repairOrder.stageIndex, s.repairOrder.woStatus);
      return { ticketKey: s.ticketKey, triaged: s.triaged, repairOrder: { ...s.repairOrder, stageIndex: synced.stageIndex, woStatus: synced.woStatus } };
    }
    case "setWoStatus": {
      if (!s.repairOrder || !event.status) return s;
      const synced = applyStatus(String(event.status), s.repairOrder.stageIndex);
      return { ticketKey: s.ticketKey, triaged: s.triaged, repairOrder: { ...s.repairOrder, stageIndex: synced.stageIndex, woStatus: synced.woStatus } };
    }
    case "reset":
      return createRoSession();
    default:
      return s;
  }
}

/** Serializes the lifecycle functions for inline use in the page (CSP allows inline script). */
export function repairOrderClientScript(): string {
  return [
    "var RO_STAGES = " + JSON.stringify(RO_STAGES) + ";",
    "var RO_CREATE_BUTTON_LABEL = " + JSON.stringify(RO_CREATE_BUTTON_LABEL) + ";",
    "var COMPLAINT_MAX = " + JSON.stringify(COMPLAINT_MAX) + ";",
    "var C_SIGNOFF_LINE = " + C_SIGNOFF_LINE.toString() + ";",
    "var C_DROP_SENTENCE = " + C_DROP_SENTENCE.toString() + ";",
    "var C_STRONG = " + "[" + C_STRONG.map(([re, w]) => "[" + re.toString() + "," + w + "]").join(",") + "]" + ";",
    "var C_WEAK = " + "[" + C_WEAK.map(([re, w]) => "[" + re.toString() + "," + w + "]").join(",") + "]" + ";",
    "var createRoSession = " + createRoSession.toString() + ";",
    "var roHash = " + roHash.toString() + ";",
    "var clean = " + clean.toString() + ";",
    "var guessAccountName = " + guessAccountName.toString() + ";",
    "var cNorm = " + cNorm.toString() + ";",
    "var cSplitSentences = " + cSplitSentences.toString() + ";",
    "var cStripLead = " + cStripLead.toString() + ";",
    "var cScore = " + cScore.toString() + ";",
    "var cNeutralizePricing = " + cNeutralizePricing.toString() + ";",
    "var cTrimClauses = " + cTrimClauses.toString() + ";",
    "var cFinish = " + cFinish.toString() + ";",
    "var summarizeComplaintDemo = " + summarizeComplaintDemo.toString() + ";",
    "var resolveComplaint = " + resolveComplaint.toString() + ";",
    "var buildRepairOrder = " + buildRepairOrder.toString() + ";",
    "var WO_CLOSED_STATUS = " + JSON.stringify(WO_CLOSED_STATUS) + ";",
    "var statusForStage = " + statusForStage.toString() + ";",
    "var stageForStatus = " + stageForStatus.toString() + ";",

    "var applyAdvance = " + applyAdvance.toString() + ";",
    "var applyStatus = " + applyStatus.toString() + ";",
    "var reduceRoSession = " + reduceRoSession.toString() + ";",
  ].join("\n");
}
