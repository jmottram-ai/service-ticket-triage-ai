/**
 * Account-scoped deep links from Territory Coverage Map AI.
 *
 * Query params: ?account=<slug>&accountName=<optional>&openTickets=<optional>
 * All inbound values are sanitized before they are used in HTML or ticket text.
 * Tickets are synthetic and deterministic for a given account id.
 */

import type { SampleTicket } from "./triage.ts";
import { MAP_ACCOUNTS } from "./queue.ts";

export const ACCOUNT_PAYLOAD_SCRIPT_ID = "account-deep-link";

const ACCOUNT_ID_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const MAX_ACCOUNT_NAME = 80;
const MAX_OPEN_TICKETS = 99;
const MIN_GENERATED_TICKETS = 3;
const MAX_GENERATED_TICKETS = 6;

export interface AccountTicket extends SampleTicket {
  unitId: string;
}

export interface AccountDeepLink {
  accountId: string;
  accountName: string;
  openTickets: number;
  openTicketsProvided: boolean;
  tickets: AccountTicket[];
}

interface TicketTemplate {
  key: string;
  title: (unitId: string) => string;
  channel: string;
  unitPrefix: string;
  text: (accountName: string, unitId: string, hours: number, contact: string) => string;
}

const CONTACTS = ["Alex", "Jordan", "Sam", "Riley", "Casey", "Morgan", "Quinn", "Avery"];

const TEMPLATES: TicketTemplate[] = [
  {
    key: "excavator-hydraulic-down",
    title: (unitId) => `Excavator ${unitId}: hydraulic leak, machine down`,
    channel: "Phone message transcribed by dispatcher",
    unitPrefix: "EX",
    text: (accountName, unitId, hours, contact) =>
      `Hi, this is ${contact} with ${accountName}. Our excavator (unit ${unitId}, about ${hours.toLocaleString("en-US")} hrs) is DOWN at the north yard. The boom cylinder is leaking hydraulic oil from the rod end and the boom won't hold. We need a technician out today if at all possible. Please call me back ASAP.`,
  },
  {
    key: "skid-steer-hose-quote",
    title: (unitId) => `Skid steer ${unitId}: hydraulic hose quote`,
    channel: "Email to parts counter",
    unitPrefix: "SS",
    text: (accountName, unitId, hours, contact) =>
      `Good afternoon, looking for a price and availability on a hydraulic hose assembly for a skid steer, unit ${unitId}, about ${hours.toLocaleString("en-US")} hrs. Need qty 2. Also heard these were backordered - what's the lead time? Need quote by Friday if possible. Thanks, ${contact} - ${accountName}`,
  },
  {
    key: "loader-final-drive-warranty",
    title: (unitId) => `Wheel loader ${unitId}: final drive warranty inquiry`,
    channel: "Email to customer support",
    unitPrefix: "WL",
    text: (accountName, unitId, hours, contact) =>
      `To whom it may concern,\n\nWe purchased a wheel loader (unit ${unitId}) earlier this year and it has roughly ${hours.toLocaleString("en-US")} hours on it. The right-hand final drive has started making a grinding noise and the machine pulls to the right. The dealer said it should still be under the standard warranty. Can you confirm whether this would be covered, and what information you need to open a warranty claim?\n\nRegards,\n${contact}, ${accountName}`,
  },
  {
    key: "generator-alternator",
    title: (unitId) => `Standby generator ${unitId}: not charging`,
    channel: "Customer portal message",
    unitPrefix: "GEN",
    text: (accountName, unitId, hours, contact) =>
      `Subject: Generator problem\n\nHello service team,\nOur standby generator (unit ${unitId}) at the ${accountName} shop failed its weekly exercise run this morning. The controller shows a battery charging alternator failure alarm and battery voltage dropped to 11.8V. The unit is not currently needed for an outage but we are worried it won't start if the power goes out. Can a technician look at the alternator and charging system this week? About ${hours.toLocaleString("en-US")} hrs on the hour meter.\n\nThanks,\n${contact}`,
  },
  {
    key: "ctl-pm-request",
    title: (unitId) => `Compact track loader ${unitId}: PM service request`,
    channel: "Email to service coordinator",
    unitPrefix: "CTL",
    text: (accountName, unitId, hours, contact) =>
      `Hi there,\n\nThis is ${contact} with ${accountName}. Our compact track loader (unit ${unitId}) is coming up on ${hours.toLocaleString("en-US")} hours and we want to schedule a 500-hour preventive maintenance service. Could you send the recommended PM kit, what is included, and the next available shop window?\n\nThanks,\n${contact}`,
  },
  {
    key: "dozer-overheat",
    title: (unitId) => `Dozer ${unitId}: overheating, still running`,
    channel: "Phone message transcribed by dispatcher",
    unitPrefix: "DZ",
    text: (accountName, unitId, hours, contact) =>
      `Hi, this is ${contact} with ${accountName}. Our dozer (unit ${unitId}, about ${hours.toLocaleString("en-US")} hrs) is overheating on the grade. Coolant temperature is climbing and we topped off the radiator, but it keeps running hot. The machine is still moving, but we need a technician to look at the cooling system before it fails. Please advise on the soonest service call.`,
  },
];

/** FNV-1a 32-bit hash so the same account always yields the same tickets. */
export function hashAccountId(accountId: string): number {
  let h = 2166136261;
  for (let i = 0; i < accountId.length; i++) {
    h ^= accountId.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function humanizeAccountSlug(slug: string): string {
  return slug
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

function stripUnsafeText(raw: string): string {
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]*>/g, "")
    .replace(/[<>"'`\\]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Returns a safe account slug, or null when the value cannot be used. */
export function sanitizeAccountId(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  // Reject anything that is not already a slug so markup cannot be coerced into an id.
  return ACCOUNT_ID_RE.test(trimmed) ? trimmed : null;
}

/** Display name: strip tags/control chars, keep readable punctuation, cap length. */
export function sanitizeAccountName(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = stripUnsafeText(raw).replace(/[^A-Za-z0-9 .,&'()/-]/g, "").replace(/\s+/g, " ").trim();
  if (!cleaned) return null;
  return cleaned.slice(0, MAX_ACCOUNT_NAME);
}

export function parseOpenTickets(raw: string | null | undefined): number | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!/^\d{1,2}$/.test(trimmed)) return null;
  const n = Number(trimmed);
  if (!Number.isInteger(n) || n < 0 || n > MAX_OPEN_TICKETS) return null;
  return n;
}

function generatedTicketCount(accountId: string, openTickets: number | null): number {
  if (openTickets === 0) return 0;
  // Honor the full requested count (previously capped at 6, which hid tickets for larger accounts).
  if (openTickets !== null) return Math.min(MAX_OPEN_TICKETS, Math.max(1, openTickets));
  return MIN_GENERATED_TICKETS + (hashAccountId(accountId) % (MAX_GENERATED_TICKETS - MIN_GENERATED_TICKETS + 1));
}

function unitIdFor(prefix: string, hash: number, index: number): string {
  const n = 100 + ((hash + index * 37) % 800);
  return `${prefix}-${n}`;
}

export function generateAccountTickets(accountId: string, accountName: string, openTickets: number | null): AccountTicket[] {
  const count = generatedTicketCount(accountId, openTickets);
  if (count === 0) return [];
  const hash = hashAccountId(accountId);
  // Keep a machine-down ticket first so Demo Mode has an immediate P1 to triage.
  const rest = TEMPLATES.slice(1);
  const start = hash % rest.length;
  const tickets: AccountTicket[] = [];
  for (let i = 0; i < count; i++) {
    const template = i === 0 ? TEMPLATES[0]! : rest[(start + i - 1) % rest.length]!;
    const unitId = unitIdFor(template.unitPrefix, hash, i);
    const hours = 400 + ((hash + i * 91) % 4200);
    const contact = CONTACTS[(hash + i) % CONTACTS.length]!;
    tickets.push({
      id: `${accountId}-${template.key}-${unitId.toLowerCase()}`,
      title: template.title(unitId),
      channel: template.channel,
      unitId,
      text: template.text(accountName, unitId, hours, contact),
    });
  }
  return tickets;
}

export function parseAccountQuery(params: URLSearchParams): AccountDeepLink | null {
  const accountId = sanitizeAccountId(params.get("account"));
  if (!accountId) return null;
  const providedName = sanitizeAccountName(params.get("accountName"));
  const known = MAP_ACCOUNTS.find((a) => a.id === accountId);
  // Known accounts always use the full name from the customer record.
  const accountName = known ? known.name : (providedName ?? humanizeAccountSlug(accountId));
  // Known map accounts use the shared repository count, so the list always matches the map.
  const parsedCount = known ? known.openCount : parseOpenTickets(params.get("openTickets"));
  const tickets = generateAccountTickets(accountId, accountName, parsedCount);
  const openTickets = parsedCount ?? tickets.length;
  return {
    accountId,
    accountName,
    openTickets,
    openTicketsProvided: parsedCount !== null,
    tickets,
  };
}

/** JSON that is safe to embed in a <script type="application/json"> tag. */
export function jsonForHtmlScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function accountPayloadScript(payload: AccountDeepLink | null): string {
  return `<script type="application/json" id="${ACCOUNT_PAYLOAD_SCRIPT_ID}">${jsonForHtmlScript(payload)}</script>`;
}
