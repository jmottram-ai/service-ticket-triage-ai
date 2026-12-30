import { test } from "node:test";
import assert from "node:assert/strict";
import {
  alertForAction,
  buildAlert,
  channelLabel,
  equipmentPhrase,
  isOverdue,
  visitPhrase,
  warningLabel,
} from "../src/customer-alerts.ts";
import { MAP_ACCOUNTS, WO_STATUSES, buildSeedQueue, openBreakdownFor } from "../src/queue.ts";
import { getHtml } from "./helpers/browser.ts";

test("every alert template uses the approved wording and never leaves a blank placeholder", () => {
  const ctx = { equipment: "Skid Steer Loader · Unit SS-214", woNumber: "RO-123456", date: "2026-12-31", window: "Morning" };
  assert.equal(buildAlert("Scheduled", ctx).text, "Your Skid Steer Loader service is scheduled for Thursday, December 31, Morning. Work order RO-123456.");
  assert.equal(buildAlert("On the way", ctx).text, "Your technician is on the way to service your Skid Steer Loader. Work order RO-123456.");
  assert.equal(buildAlert("Waiting on parts", ctx).text, "We're waiting on a part for your Skid Steer Loader. We'll contact you when we have a date. Work order RO-123456.");
  assert.equal(buildAlert("Delayed", ctx).text, "Your Skid Steer Loader service has moved to Thursday, December 31, Morning. We're sorry for the delay. Work order RO-123456.");
  assert.equal(buildAlert("Estimate ready", ctx).text, "Your repair estimate for your Skid Steer Loader is ready. Tap Approve to go ahead. Work order RO-123456.");
  assert.equal(buildAlert("Complete", ctx).text, "Service on your Skid Steer Loader is complete. Work order RO-123456. Thank you for your business.");
  assert.equal(buildAlert("General update", ctx).text, "Your Skid Steer Loader service request is still open and we're working on it. We'll contact you when there's news. Reference RO-123456.");
  assert.match(buildAlert("Scheduled", ctx).emailText, /^\[Your service visit is scheduled\] /);
  assert.equal(equipmentPhrase(""), "equipment");
  assert.equal(visitPhrase("", ""), "");
  assert.doesNotMatch(buildAlert("Scheduled", { equipment: "", woNumber: "RO-1" }).text, /\{|\}|undefined|null/);
  assert.doesNotMatch(JSON.stringify(buildAlert("Estimate ready", ctx)), /\$|price|total/i);
});

test("triggers fire once for the table events and stay quiet for internal changes", () => {
  const base = { status: "Converted to WO", woStatus: "Waiting for Approval", stageIndex: 1, appointmentDate: null, appointmentWindow: null, techName: null };
  assert.equal(alertForAction("createWorkOrder", base, base), null);
  assert.equal(alertForAction("load", base, base), null);
  assert.equal(alertForAction("reload", base, base), null);
  assert.equal(alertForAction("seed", base, base), null);
  assert.equal(alertForAction("sameValue", base, base), null);
  assert.equal(alertForAction("approve", base, { ...base, woStatus: "Waiting for Tech" }), null);
  assert.equal(alertForAction("saveAppointment", base, { ...base, appointmentDate: "2026-12-31", appointmentWindow: "Morning" }), "Scheduled");
  assert.equal(alertForAction("saveAppointment", { ...base, appointmentDate: "2026-12-31", appointmentWindow: "Morning" }, { ...base, appointmentDate: "2026-12-31", appointmentWindow: "Morning" }), null);
  assert.equal(alertForAction("saveAppointment", { ...base, appointmentDate: "2026-12-31", appointmentWindow: "Morning" }, { ...base, appointmentDate: "2027-01-02", appointmentWindow: "Afternoon" }), "Delayed");
  assert.equal(alertForAction("techOnTheWay", base, { ...base, appointmentDate: "2026-12-31", techName: "Alex Rivera" }), "On the way");
  assert.equal(alertForAction("techOnTheWay", base, base), null);
  assert.equal(alertForAction("statusChange", base, { ...base, woStatus: "Waiting for Parts" }), "Waiting on parts");
  assert.equal(alertForAction("statusChange", base, { ...base, woStatus: "Waiting for Tech" }), null);
  assert.equal(alertForAction("statusChange", base, { ...base, woStatus: "Tech Assigned" }), null);
  assert.equal(alertForAction("statusChange", { ...base, woStatus: "Tech Assigned" }, { ...base, woStatus: "Waiting for Approval" }), "Estimate ready");
  assert.equal(alertForAction("sendEstimate", base, base), "Estimate ready");
  assert.equal(alertForAction("advanceStage", base, { ...base, stageIndex: 2, woStatus: "Waiting for Tech" }), "Estimate ready");
  assert.equal(alertForAction("close", { ...base, woStatus: "Tech Assigned" }, { ...base, status: "Closed", woStatus: "Completed" }), "Complete");
  assert.equal(alertForAction("sendUpdate", base, base), "General update");
  for (const s of ["Waiting for Tech", "Tech Assigned", "Tech Working on It"]) {
    assert.equal(alertForAction("statusChange", base, { ...base, woStatus: s }), null, s);
  }
});

test("preference, warning labels, and seed data stay within the approved lists", () => {
  assert.equal(channelLabel("Email"), "Email");
  assert.equal(channelLabel("Both"), "Both");
  assert.equal(channelLabel("Text"), "Text");
  assert.equal(warningLabel(26), "No customer update in 26 hours");
  assert.equal(isOverdue(26, 24), true);
  assert.equal(isOverdue(10, 24), false);
  const seed = buildSeedQueue();
  const overdue = seed.filter((i) => i.status !== "Closed" && (i.seedAgeHours || 0) >= 24);
  assert.ok(overdue.length >= 1 && overdue.length <= 8, String(overdue.length));
  assert.ok(overdue.some((i) => i.accountId === "lone-star-pipeline"));
  assert.ok(seed.some((i) => i.warranty));
  assert.deepEqual([...WO_STATUSES], ["Waiting for Parts", "Waiting for Tech", "Waiting for Approval", "Tech Assigned", "Tech Working on It", "Complete, waiting to close"]);
  for (const account of MAP_ACCOUNTS) assert.equal(openBreakdownFor(seed, account.id).open, account.openCount, account.id);
});

test("the served page has simulated alerts, warranty controls, and no phone, email, mailto or sms fields", async () => {
  const html = await getHtml();
  assert.match(html, /Send customer update \(simulated\)/);
  assert.match(html, /Send estimate for approval/);
  assert.match(html, /Tech on the way/);
  assert.match(html, /Simulated · nothing was sent/);
  assert.match(html, /id="ticketWarranty"/);
  assert.match(html, /id="woWarranty"/);
  assert.match(html, /<option value="warranty">Warranty<\/option>/);
  assert.match(html, /id="kpiNoUpdate"/);
  assert.match(html, /No customer update/);
  assert.doesNotMatch(html, /mailto:|sms:/i);
  assert.doesNotMatch(html, /type="tel"|type="email"|name="phone"|name="email"/i);
  assert.doesNotMatch(html, /Brooks|Jacksonville|HVAC|MEP|Amazon|building solutions|™|®/i);
  assert.doesNotMatch(html, /raven/i);
  assert.match(html, /class="alert-glyph"[^>]*aria-hidden="true"/);
  assert.equal((html.match(/clickCreateWorkOrder/g) ?? []).length, 2);
});

test("reply answers use plain templates based on the work order status", async () => {
  const { buildReplyAnswer } = await import("../src/customer-alerts.ts");
  const base = { equipment: "Skid Steer Loader · SS-1", woNumber: "RO-100001" };
  assert.equal(buildReplyAnswer("What's the ETA?", { ...base, woStatus: "Waiting for Parts" }).text,
    "We're waiting on a part for your Skid Steer Loader. Parts are expected in 3 business days, and we'll contact you to schedule once they arrive. Work order RO-100001.");
  assert.match(buildReplyAnswer("What's the ETA?", { ...base, woStatus: "Tech Assigned" }).text, /finished within 2 business days/);
  assert.match(buildReplyAnswer("What's the ETA?", { ...base, woStatus: "Tech Working on It", appointmentDate: "2026-12-30", appointmentWindow: "Morning" }).text, /scheduled for Wednesday, December 30, Morning/);
  assert.match(buildReplyAnswer("What's the ETA?", { ...base, woStatus: "Complete, waiting to close" }).text, /is ready/);
  assert.match(buildReplyAnswer("What's the ETA?", { ...base, woStatus: "Waiting for Approval" }).text, /approval of the estimate/);
  assert.match(buildReplyAnswer("What's the ETA?", { ...base, woStatus: "Completed", closed: true }).text, /complete/);
  assert.equal(buildReplyAnswer("Please call me", base).text, "Thanks for letting us know. A service advisor will call you today between 2:00 and 4:00 PM ET. Work order RO-100001.");
  assert.match(buildReplyAnswer("Thanks!", base).text, /^You're welcome\./);
  assert.doesNotMatch(buildReplyAnswer("What's the ETA?", {}).text, /undefined|null/);
});
