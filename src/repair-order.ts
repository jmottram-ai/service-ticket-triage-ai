/**
 * Simulated Repair Order (RO) view for the Service Ticket Triage demo.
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
  complaint: string;
  priority: string;
  category: string;
  warranty: { flagged: boolean; label: string };
  stageIndex: number;
  stages: string[];
  lines: RoLine[];
  simulated: true;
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
    complaint: clean(t.faultSummary, 600) || ticketText.slice(0, 300) || "No summary available",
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
      const next = Math.min(s.repairOrder.stageIndex + 1, RO_STAGES.length - 1);
      return { ticketKey: s.ticketKey, triaged: s.triaged, repairOrder: { ...s.repairOrder, stageIndex: next } };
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
    "var createRoSession = " + createRoSession.toString() + ";",
    "var roHash = " + roHash.toString() + ";",
    "var clean = " + clean.toString() + ";",
    "var guessAccountName = " + guessAccountName.toString() + ";",
    "var buildRepairOrder = " + buildRepairOrder.toString() + ";",
    "var reduceRoSession = " + reduceRoSession.toString() + ";",
  ].join("\n");
}
