/**
 * Simulated customer status alerts. Messages come from these templates only.
 * Nothing here sends SMS or email, and nothing makes a network request.
 */

export const ALERT_KINDS = [
  "Scheduled",
  "On the way",
  "Waiting on parts",
  "Delayed",
  "Estimate ready",
  "Complete",
  "General update",
] as const;
export type AlertKind = (typeof ALERT_KINDS)[number];

export const CUSTOMER_PREFS = ["Text", "Email", "Both"] as const;
export type CustomerPref = (typeof CUSTOMER_PREFS)[number];

export const WARN_HOUR_CHOICES = [4, 24, 48] as const;
export const DEFAULT_WARN_HOURS = 24;
export const DEFAULT_PREF: CustomerPref = "Text";

export const CANNED_REPLIES = ["Thanks!", "Please call me", "What's the ETA?"] as const;

export const TIME_WINDOWS = ["Morning", "Afternoon", "Late afternoon"] as const;
export const SYNTHETIC_TECHS = ["Alex Rivera", "Sam Chen", "Jordan Hale"] as const;

export interface AlertContext {
  equipment?: string | null;
  woNumber?: string | null;
  ticketNumber?: string | null;
  date?: string | null;
  window?: string | null;
}

export interface BuiltAlert {
  kind: AlertKind | "Customer reply" | "Estimate approved";
  subject: string;
  text: string;
  emailText: string;
}

const ALERT_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function equipmentPhrase(equipment: string | null | undefined): string {
  const raw = String(equipment || "").replace(/\s+/g, " ").trim();
  if (!raw || /^equipment not specified$/i.test(raw)) return "equipment";
  const type = raw.split("·")[0]!.trim();
  return type || "equipment";
}

export function visitPhrase(date: string | null | undefined, window: string | null | undefined): string {
  const d = String(date || "").trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  if (!m) return "";
  const dt = new Date(Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!));
  if (Number.isNaN(dt.getTime())) return "";
  const day = DAYS[dt.getUTCDay()] + ", " + ALERT_MONTHS[dt.getUTCMonth()] + " " + dt.getUTCDate();
  const w = String(window || "").trim();
  return w ? day + ", " + w : day;
}

function woRef(ctx: AlertContext): string {
  return String(ctx.woNumber || ctx.ticketNumber || "").trim();
}

function fill(kind: AlertKind, ctx: AlertContext): { subject: string; text: string } {
  const eq = equipmentPhrase(ctx.equipment);
  const wo = woRef(ctx);
  const visit = visitPhrase(ctx.date, ctx.window);
  const woBit = wo ? " Work order " + wo + "." : "";
  const refBit = wo ? " Reference " + wo + "." : "";
  if (kind === "Scheduled") {
    return {
      subject: "Your service visit is scheduled",
      text: visit
        ? "Your " + eq + " service is scheduled for " + visit + "." + woBit
        : "Your " + eq + " service is scheduled." + woBit,
    };
  }
  if (kind === "On the way") {
    return { subject: "Your technician is on the way", text: "Your technician is on the way to service your " + eq + "." + woBit };
  }
  if (kind === "Waiting on parts") {
    return {
      subject: "Waiting on a part for your " + eq,
      text: "We're waiting on a part for your " + eq + ". We'll contact you when we have a date." + woBit,
    };
  }
  if (kind === "Delayed") {
    return {
      subject: "Your service visit has moved",
      text: visit
        ? "Your " + eq + " service has moved to " + visit + ". We're sorry for the delay." + woBit
        : "Your " + eq + " service has moved. We're sorry for the delay." + woBit,
    };
  }
  if (kind === "Estimate ready") {
    return {
      subject: "Your repair estimate is ready",
      text: "Your repair estimate for your " + eq + " is ready. Tap Approve to go ahead." + woBit,
    };
  }
  if (kind === "Complete") {
    return {
      subject: "Your " + eq + " service is complete",
      text: "Service on your " + eq + " is complete." + woBit + " Thank you for your business.",
    };
  }
  return {
    subject: "Update on your " + eq,
    text: "Your " + eq + " service request is still open and we're working on it. We'll contact you when there's news." + refBit,
  };
}

export function buildAlert(kind: AlertKind, ctx: AlertContext = {}): BuiltAlert {
  const m = fill(kind, ctx);
  return { kind, subject: m.subject, text: m.text, emailText: "[" + m.subject + "] " + m.text };
}

export interface ReplyContext {
  equipment?: string | null;
  woNumber?: string | null;
  ticketNumber?: string | null;
  woStatus?: string | null;
  stageIndex?: number | null;
  closed?: boolean;
  appointmentDate?: string | null;
  appointmentWindow?: string | null;
}

/**
 * Plain reply templates for the service team's answer to a customer's quick reply.
 * Deterministic: the same reply, status and stage always give the same message.
 */
export function buildReplyAnswer(reply: string, ctx: ReplyContext = {}): { kind: string; subject: string; text: string; emailText: string } {
  const eq = equipmentPhrase(ctx.equipment);
  const wo = woRef(ctx);
  const woBit = wo ? " Work order " + wo + "." : "";
  const status = ctx.closed ? "Completed" : String(ctx.woStatus || "");
  let subject = "Re: your message";
  let text = "";
  if (reply === "What's the ET\u0041?") {
    subject = "About your " + eq;
    if (status === "Completed") {
      text = "Service on your " + eq + " is complete." + woBit + " Thank you for your business.";
    } else if (status === "Complete, waiting to close") {
      text = "Your " + eq + " is ready. The work is finished, and we'll close the work order shortly." + woBit;
    } else if (status === "Waiting for Parts") {
      text = "We're waiting on a part for your " + eq + ". Parts are expected in 3 business days, and we'll contact you to schedule once they arrive." + woBit;
    } else if (status === "Tech Assigned" || status === "Tech Working on It") {
      const visit = visitPhrase(ctx.appointmentDate, ctx.appointmentWindow);
      text = visit
        ? "Your " + eq + " is scheduled for " + visit + ". We expect the work to be finished by the end of that day." + woBit
        : "A technician is assigned to your " + eq + ". We expect the work to be finished within 2 business days." + woBit;
    } else if (status === "Waiting for Tech") {
      text = "Your " + eq + " is approved and waiting for a technician. We'll send you a date as soon as one is scheduled." + woBit;
    } else if (status === "Waiting for Approval") {
      text = "We're waiting for your approval of the estimate for your " + eq + ". Once it's approved, we'll schedule the work and send you a date." + woBit;
    } else {
      text = "We're still reviewing your " + eq + " service request. We'll contact you when there's news." + (wo ? " Reference " + wo + "." : "");
    }
  } else if (reply === "Please call me") {
    subject = "We'll call you";
    text = "Thanks for letting us know. A service advisor will call you today between 2:00 and 4:00 PM ET." + woBit;
  } else {
    subject = "Thank you";
    text = "You're welcome. We'll keep you posted on your " + eq + "." + woBit;
  }
  return { kind: "Reply to customer", subject, text, emailText: "[" + subject + "] " + text };
}

export function channelLabel(pref: CustomerPref | string | null | undefined): string {
  return pref === "Email" || pref === "Both" ? pref : "Text";
}

export function hoursSince(fromMs: number, nowMs: number): number {
  return Math.max(0, Math.floor((nowMs - fromMs) / 3600000));
}

export function warningLabel(hours: number): string {
  return "No customer update in " + hours + " hour" + (hours === 1 ? "" : "s");
}

export function isOverdue(ageHours: number, limitHours: number): boolean {
  return ageHours >= limitHours;
}

export function appointmentStamp(date: string | null | undefined, window: string | null | undefined): number {
  const visit = visitPhrase(date, window);
  if (!visit) return 0;
  const order = TIME_WINDOWS.indexOf((window || "") as (typeof TIME_WINDOWS)[number]);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || ""));
  if (!m) return 0;
  return Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!) + (order < 0 ? 0 : order) * 3600000;
}

export interface ChangeSnapshot {
  status?: string | null;
  woStatus?: string | null;
  stageIndex?: number | null;
  appointmentDate?: string | null;
  appointmentWindow?: string | null;
  techName?: string | null;
}

export type AlertAction =
  | "load"
  | "reload"
  | "seed"
  | "createWorkOrder"
  | "saveAppointment"
  | "techOnTheWay"
  | "sendEstimate"
  | "statusChange"
  | "advanceStage"
  | "close"
  | "approve"
  | "sendUpdate"
  | "sameValue";

/**
 * Decide which alert, if any, a coordinator action should fire.
 * Loading, reloading, seeding, creating a work order, and saving the same value fire nothing.
 * One change gives at most one alert. Approve never sends a second alert.
 */
export function alertForAction(action: AlertAction, prev: ChangeSnapshot, next: ChangeSnapshot): AlertKind | null {
  if (action === "load" || action === "reload" || action === "seed" || action === "createWorkOrder" || action === "sameValue" || action === "approve") {
    return null;
  }
  if (action === "sendUpdate") return "General update";
  if (action === "sendEstimate") return "Estimate ready";
  if (action === "techOnTheWay") {
    return next.appointmentDate && next.techName ? "On the way" : null;
  }
  if (action === "saveAppointment") {
    const prevStamp = appointmentStamp(prev.appointmentDate, prev.appointmentWindow);
    const nextStamp = appointmentStamp(next.appointmentDate, next.appointmentWindow);
    if (!nextStamp) return null;
    if (!prevStamp) return "Scheduled";
    if (nextStamp === prevStamp) return null;
    return nextStamp > prevStamp ? "Delayed" : "Scheduled";
  }
  if (action === "close" || (next.woStatus === "Completed" && prev.woStatus !== "Completed") || (next.status === "Closed" && prev.status !== "Closed" && next.woStatus === "Completed")) {
    return next.woStatus === "Completed" || action === "close" ? "Complete" : null;
  }
  if (action === "statusChange") {
    if (next.woStatus === prev.woStatus) return null;
    if (next.woStatus === "Waiting for Parts") return "Waiting on parts";
    if (next.woStatus === "Waiting for Approval") return "Estimate ready";
    if (next.woStatus === "Completed") return "Complete";
    return null;
  }
  if (action === "advanceStage") {
    if ((next.stageIndex || 0) === (prev.stageIndex || 0)) return null;
    if (next.woStatus === "Waiting for Parts" && prev.woStatus !== "Waiting for Parts") return "Waiting on parts";
    if (next.stageIndex === 2 && prev.stageIndex !== 2) return "Estimate ready";
    if (next.woStatus === "Completed") return "Complete";
    return null;
  }
  return null;
}

export function formatEt(iso: string | number | Date): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(d) + " ET";
}

export function customerAlertsClientScript(): string {
  const fns = [
    equipmentPhrase, visitPhrase, woRef, fill, buildAlert, channelLabel, hoursSince, warningLabel,
    isOverdue, appointmentStamp, alertForAction, formatEt, buildReplyAnswer,
  ];
  return [
    "var ALERT_KINDS = " + JSON.stringify(ALERT_KINDS) + ";",
    "var CUSTOMER_PREFS = " + JSON.stringify(CUSTOMER_PREFS) + ";",
    "var WARN_HOUR_CHOICES = " + JSON.stringify(WARN_HOUR_CHOICES) + ";",
    "var DEFAULT_WARN_HOURS = " + JSON.stringify(DEFAULT_WARN_HOURS) + ";",
    "var DEFAULT_PREF = " + JSON.stringify(DEFAULT_PREF) + ";",
    "var CANNED_REPLIES = " + JSON.stringify(CANNED_REPLIES) + ";",
    "var TIME_WINDOWS = " + JSON.stringify(TIME_WINDOWS) + ";",
    "var SYNTHETIC_TECHS = " + JSON.stringify(SYNTHETIC_TECHS) + ";",
    "var ALERT_MONTHS = " + JSON.stringify(ALERT_MONTHS) + ";",
    "var DAYS = " + JSON.stringify(DAYS) + ";",
    ...fns.map((fn) => "var " + fn.name + " = " + fn.toString() + ";"),
  ].join("\n");
}
