/**
 * Persistent service queue: seeded synthetic triage tickets + work orders for every
 * Territory Coverage Map account, plus browser-side changes saved in localStorage.
 *
 * Shared source of truth: MAP_ACCOUNTS mirrors the map's account ids and openTickets counts.
 * For each account, openCount = open triage tickets + open work orders.
 * Seeded work orders are records that were already converted through the explicit
 * Create Work Order step; nothing here creates a work order automatically.
 */

import { generateAccountTickets, hashAccountId, jsonForHtmlScript } from "./account-context.ts";
import { demoTriage } from "./triage.ts";
import { buildRepairOrder, RO_STAGES, type RepairOrder } from "./repair-order.ts";

export const MAP_ORIGIN = "https://map.jmottram-ai.com";
export const QUEUE_STORAGE_KEY = "triage-queue-v1";
export const QUEUE_SEED_SCRIPT_ID = "queue-seed";

export type QueueStatus = "New" | "Triaged" | "Converted to WO" | "Closed";
export const QUEUE_STATUSES: QueueStatus[] = ["New", "Triaged", "Converted to WO", "Closed"];

/**
 * Work order statuses: Jason's approved Open Ticket board list, plus Complete, waiting to close.
 * A closed work order is "Completed". No other work order statuses are used.
 */
export type WorkOrderStatus =
  | "Waiting for Parts"
  | "Waiting for Tech"
  | "Waiting for Approval"
  | "Tech Assigned"
  | "Tech Working on It"
  | "Complete, waiting to close";
export const WO_STATUSES: WorkOrderStatus[] = [
  "Waiting for Parts",
  "Waiting for Tech",
  "Waiting for Approval",
  "Tech Assigned",
  "Tech Working on It",
  "Complete, waiting to close",
];
export const WO_CLOSED_STATUS = "Completed" as const;
/** A work order just created by the explicit Create Work Order click awaits customer approval of the estimate. */
export const NEW_WO_STATUS: WorkOrderStatus = "Waiting for Approval";

export interface MapAccountSeed {
  id: string;
  name: string;
  /** Same number the Territory Coverage Map shows as "Open tickets". */
  openCount: number;
}

/** Mirror of territory-coverage-map-ai src/accounts.js (id, name, openTickets). Synthetic. */
export const MAP_ACCOUNTS: MapAccountSeed[] = [
  { id: "heartland-earthworks", name: "Heartland Earthworks", openCount: 9 },
  { id: "cornbelt-aggregate", name: "Cornbelt Aggregate & Haul", openCount: 2 },
  { id: "hoosier-site-development", name: "Hoosier Site Development", openCount: 5 },
  { id: "lakeshore-paving", name: "Lakeshore Paving Partners", openCount: 1 },
  { id: "north-star-excavating", name: "North Star Excavating", openCount: 7 },
  { id: "buckeye-demolition", name: "Buckeye Demolition & Recycling", openCount: 3 },
  { id: "gateway-rail-aggregate", name: "Gateway Rail & Aggregate", openCount: 11 },
  { id: "blue-ridge-civil", name: "Blue Ridge Civil", openCount: 4 },
  { id: "palmetto-site-works", name: "Palmetto Site Works", openCount: 8 },
  { id: "lowcountry-marine-dredge", name: "Low Country Marine & Dredge", openCount: 10 },
  { id: "gulf-coast-storm-recovery", name: "Gulf Coast Storm Recovery", openCount: 6 },
  { id: "bluegrass-quarry-group", name: "Bluegrass Quarry Group", openCount: 2 },
  { id: "music-row-concrete", name: "Music Row Concrete & Civil", openCount: 5 },
  { id: "chattanooga-ridge-grading", name: "Chattanooga Ridge Grading", openCount: 3 },
  { id: "red-river-aggregates", name: "Red River Aggregates", openCount: 8 },
  { id: "lone-star-pipeline", name: "Lone Star Pipeline Services", openCount: 12 },
  { id: "alamo-city-earthmoving", name: "Alamo City Earthmoving", openCount: 4 },
  { id: "trinity-valley-contractors", name: "Trinity Valley Contractors", openCount: 6 },
  { id: "sooner-roadbuilders", name: "Sooner Oilfield Roadbuilders", openCount: 2 },
  { id: "delta-levee-drainage", name: "Delta Levee & Drainage", openCount: 4 },
  { id: "front-range-quarry", name: "Front Range Quarry", openCount: 5 },
  { id: "wasatch-mountain-excavation", name: "Wasatch Mountain Excavation", openCount: 3 },
  { id: "snake-river-infrastructure", name: "Snake River Infrastructure", openCount: 7 },
  { id: "big-sky-aggregate", name: "Big Sky Aggregate & Haul", openCount: 3 },
  { id: "high-desert-utility", name: "High Desert Utility Builders", openCount: 6 },
  { id: "cheyenne-wind-civil", name: "Cheyenne Wind & Civil", openCount: 1 },
];

export interface QueueWorkOrder extends RepairOrder {
  /** Technician-entered 3 Cs for seeded work orders (already worked). */
  stageName?: string;
  /** Work order status from the approved board list (or "Completed" once closed). */
  woStatus?: WorkOrderStatus | typeof WO_CLOSED_STATUS;
  appointmentDate?: string | null;
  appointmentWindow?: string | null;
  techName?: string | null;
  estimateSent?: boolean;
}

export type CustomerPref = "Text" | "Email" | "Both";

export interface QueueItem {
  id: string;
  accountId: string | null;
  accountName: string;
  title: string;
  channel: string;
  text: string;
  status: QueueStatus;
  seeded: boolean;
  workOrder: QueueWorkOrder | null;
  triage?: unknown;
  createdAt?: string;
  /** Shared warranty flag for the ticket and, after conversion, its work order. */
  warranty?: boolean;
  customerPref?: CustomerPref;
  /** Hours since the last customer update (or since open), relative to page load. */
  seedAgeHours?: number;
}

export interface OpenBreakdown {
  open: number;
  tickets: number;
  workOrders: number;
}

/** Split an account's open count into triage tickets still open and work orders already opened. */
export function splitOpenCount(openCount: number): OpenBreakdown {
  const n = Math.max(0, Math.floor(Number(openCount) || 0));
  if (n <= 1) return { open: n, tickets: n, workOrders: 0 };
  const workOrders = Math.max(1, Math.round(n / 3));
  return { open: n, tickets: n - workOrders, workOrders };
}

export function mapAccountUrl(accountId: string | null | undefined): string {
  return accountId ? MAP_ORIGIN + "/?account=" + encodeURIComponent(accountId) : MAP_ORIGIN + "/";
}

const TECH_CAUSES = [
  "Rod seal on the boom cylinder worn; scored rod surface.",
  "Hydraulic hose abraded against the frame bracket.",
  "Final drive bearing worn, metal flakes in the gear oil.",
  "Charging alternator brushes worn; regulator output low.",
  "Scheduled 500-hour interval reached; filters at end of service life.",
  "Radiator core blocked with debris; fan belt glazed.",
];
const TECH_CORRECTIONS = [
  "Replaced cylinder seal kit, polished rod, pressure tested.",
  "Replaced hose assembly, rerouted and clamped clear of the bracket.",
  "Replaced final drive bearing and seals, refilled gear oil.",
  "Replaced alternator and belt, verified charging voltage.",
  "Completed 500-hour PM service with OEM filter kit.",
  "Cleaned radiator core, replaced fan belt, verified coolant temperature.",
];

/**
 * Deterministic, realistic status for a seeded open work order, tied to its lifecycle stage:
 * Intake / Estimate / Customer Approval -> Waiting for Approval.
 * Scheduled -> Waiting for Tech, Waiting for Parts, Tech Assigned or Tech Working on It.
 */
export function seededWoStatus(stageIndex: number, hash: number, index: number): WorkOrderStatus {
  // Independent of stageIndex (which is (hash + index) % 4), so both alternatives occur.
  const alt = Math.floor((hash + index) / 4) % 2 === 1;
  if (stageIndex <= 1) return "Waiting for Approval";
  if (stageIndex === 2) return alt ? "Waiting for Parts" : "Waiting for Tech";
  return alt ? "Tech Working on It" : "Tech Assigned";
}

function seededWorkOrder(item: { text: string }, accountName: string, index: number, hash: number): QueueWorkOrder {
  const triage = demoTriage(item.text);
  const ro = buildRepairOrder(triage, { accountName, ticketText: item.text, mode: "demo" });
  const pick = (hash + index) % TECH_CAUSES.length;
  const initialStage = (hash + index) % (RO_STAGES.length - 1); // open WOs are not yet invoiced
  const woStatus = seededWoStatus(initialStage, hash, index);
  // Keep the seeded statuses and their appointments, but place each work order at a matching stage.
  let stageIndex = initialStage;
  if (woStatus === "Waiting for Parts" || woStatus === "Waiting for Tech") stageIndex = 3;
  else if (initialStage === 1 && Math.floor((hash + index) / 8) % 2 === 0) stageIndex = 2;
  const windows = ["Morning", "Afternoon", "Late afternoon"] as const;
  const techs = ["Alex Rivera", "Sam Chen", "Jordan Hale"] as const;
  const scheduled = initialStage >= 3 || woStatus === "Tech Assigned" || woStatus === "Tech Working on It";
  const day = 29 + ((hash + index) % 5); // Dec 29–Jan 2, after the demo's fixed today of Dec 28
  const date = day <= 31 ? "2026-12-" + String(day).padStart(2, "0") : "2027-01-0" + (day - 31);
  return {
    ...ro,
    cause: TECH_CAUSES[pick]!,
    correction: TECH_CORRECTIONS[pick]!,
    stageIndex,
    stageName: RO_STAGES[stageIndex],
    woStatus,
    appointmentDate: scheduled ? date : null,
    appointmentWindow: scheduled ? windows[(hash + index) % 3]! : null,
    techName: woStatus === "Tech Assigned" || woStatus === "Tech Working on It" ? techs[(hash + index) % 3]! : null,
    estimateSent: false,
    warranty: ro.warranty,
  };
}

function seedAgeHours(accountId: string, index: number, hash: number, openIndex: number): number {
  // A few overdue items only, including one for Lone Star. Ages stay relative to page load.
  if (accountId === "lone-star-pipeline" && openIndex === 0) return 26;
  if (accountId === "heartland-earthworks" && openIndex === 1) return 30;
  if (accountId === "gateway-rail-aggregate" && openIndex === 0) return 52;
  return 2 + ((hash + index) % 10);
}

function seedPref(hash: number, index: number): CustomerPref {
  const n = (hash + index) % 7;
  return n === 0 ? "Email" : n === 1 ? "Both" : "Text";
}

function seedWarranty(text: string, category: string | undefined, hash: number, index: number): boolean {
  return category === "Warranty" || /warrant/i.test(text) || (hash + index) % 11 === 0;
}

function titleFromText(text: string): string {
  const first = String(text || "").split(/\n/).map((l) => l.trim()).filter(Boolean)[0] || "Ticket";
  return first.length > 70 ? first.slice(0, 67) + "..." : first;
}

/** Deterministic seeded queue for every map account. */
export function buildSeedQueue(): QueueItem[] {
  const items: QueueItem[] = [];
  for (const account of MAP_ACCOUNTS) {
    const split = splitOpenCount(account.openCount);
    const hash = hashAccountId(account.id);
    const generated = generateAccountTickets(account.id, account.name, Math.max(1, account.openCount + 1));
    // Open triage tickets first (some New, some already Triaged), then open work orders.
    for (let i = 0; i < split.tickets; i++) {
      const t = generated[i]!;
      const triage = i % 2 === 0 ? undefined : demoTriage(t.text);
      items.push({
        id: t.id,
        accountId: account.id,
        accountName: account.name,
        title: t.title,
        channel: t.channel,
        text: t.text,
        status: i % 2 === 0 ? "New" : "Triaged",
        seeded: true,
        workOrder: null,
        warranty: seedWarranty(t.text, triage?.category, hash, i),
        customerPref: seedPref(hash, i),
        seedAgeHours: seedAgeHours(account.id, i, hash, i),
        ...(triage ? { triage } : {}),
      });
    }
    for (let j = 0; j < split.workOrders; j++) {
      const t = generated[split.tickets + j]!;
      const workOrder = seededWorkOrder(t, account.name, j, hash);
      items.push({
        id: t.id,
        accountId: account.id,
        accountName: account.name,
        title: t.title,
        channel: t.channel,
        text: t.text,
        status: "Converted to WO",
        seeded: true,
        workOrder,
        triage: demoTriage(t.text),
        warranty: !!(workOrder.warranty && workOrder.warranty.flagged) || seedWarranty(t.text, workOrder.category, hash, split.tickets + j),
        customerPref: seedPref(hash, split.tickets + j),
        seedAgeHours: seedAgeHours(account.id, j, hash, split.tickets + j),
      });
    }
    // One closed historical ticket per account (not counted as open). Plugs into a future per-customer RO history.
    const closed = generated[account.openCount]!;
    items.push({
      id: closed.id + "-closed",
      accountId: account.id,
      accountName: account.name,
      title: closed.title,
      channel: closed.channel,
      text: closed.text,
      status: "Closed",
      seeded: true,
      workOrder: null,
    });
  }
  return items;
}

export function openBreakdownFor(items: QueueItem[], accountId: string | null): OpenBreakdown {
  let tickets = 0;
  let workOrders = 0;
  for (const it of items) {
    if (accountId && it.accountId !== accountId) continue;
    if (it.status === "Closed") continue;
    if (it.status === "Converted to WO") workOrders++;
    else tickets++;
  }
  return { open: tickets + workOrders, tickets, workOrders };
}

export function queueSeedScript(items: QueueItem[] = buildSeedQueue()): string {
  return `<script type="application/json" id="${QUEUE_SEED_SCRIPT_ID}">${jsonForHtmlScript({ accounts: MAP_ACCOUNTS, items })}</script>`;
}

export { titleFromText };
