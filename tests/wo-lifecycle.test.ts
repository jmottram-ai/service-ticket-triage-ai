import { test } from "node:test";
import assert from "node:assert/strict";
import { applyAdvance, applyStatus, stageForStatus, statusForStage } from "../src/wo-lifecycle.ts";
import { createRoSession, reduceRoSession } from "../src/repair-order.ts";
import { demoTriage, SAMPLE_TICKETS } from "../src/triage.ts";

test("advancing a stage updates the matching work order status", () => {
  assert.deepEqual(applyAdvance(0, "Waiting for Approval"), { stageIndex: 1, woStatus: "Waiting for Approval" });
  assert.deepEqual(applyAdvance(1, "Waiting for Approval"), { stageIndex: 2, woStatus: "Waiting for Approval" });
  assert.deepEqual(applyAdvance(2, "Waiting for Parts"), { stageIndex: 3, woStatus: "Tech Assigned" });
  assert.deepEqual(applyAdvance(3, "Tech Working on It"), { stageIndex: 4, woStatus: "Complete, waiting to close" });
});

test("changing the work order status updates the matching lifecycle stage", () => {
  assert.equal(stageForStatus("Waiting for Approval", 0), 0);
  assert.equal(stageForStatus("Waiting for Parts", 1), 3);
  assert.equal(stageForStatus("Tech Assigned", 2), 3);
  assert.equal(stageForStatus("Completed", 3), 4);
  assert.deepEqual(applyStatus("Waiting for Parts", 0), { stageIndex: 3, woStatus: "Waiting for Parts" });
  assert.equal(statusForStage(2, "Waiting for Parts"), "Waiting for Approval");
});

test("the repair order reducer keeps stage and status together", () => {
  const text = SAMPLE_TICKETS[0]!.text;
  let s = reduceRoSession(createRoSession(), { type: "triage", ticketKey: "s1" });
  s = reduceRoSession(s, { type: "clickCreateWorkOrder", triage: demoTriage(text), context: { ticketText: text } });
  assert.equal(s.repairOrder!.stageIndex, 0);
  assert.equal(s.repairOrder!.woStatus, "Waiting for Approval");
  s = reduceRoSession(s, { type: "advanceStage" });
  assert.equal(s.repairOrder!.stageIndex, 1);
  assert.equal(s.repairOrder!.woStatus, "Waiting for Approval");
  s = reduceRoSession(s, { type: "setWoStatus", status: "Tech Assigned" });
  assert.equal(s.repairOrder!.stageIndex, 3);
  assert.equal(s.repairOrder!.woStatus, "Tech Assigned");
  s = reduceRoSession(s, { type: "advanceStage" });
  // Invoiced waits to close; the work order closes only with the Close button.
  assert.equal(s.repairOrder!.woStatus, "Complete, waiting to close");
  assert.equal(statusForStage(4, "Tech Assigned"), "Complete, waiting to close");
});

test("every lifecycle stage has a matching status, and seeded work orders agree", async () => {
  const { buildSeedQueue } = await import("../src/queue.ts");
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => statusForStage(i)), [
    "Waiting for Approval",
    "Waiting for Approval",
    "Waiting for Approval",
    "Tech Assigned",
    "Complete, waiting to close",
  ]);
  for (let i = 0; i < 5; i++) {
    assert.deepEqual(applyStatus("Complete, waiting to close", i), { stageIndex: 4, woStatus: "Complete, waiting to close" });
  }
  const allowed: Record<number, string[]> = {
    0: ["Waiting for Approval"],
    1: ["Waiting for Approval"],
    2: ["Waiting for Approval"],
    3: ["Waiting for Parts", "Waiting for Tech", "Tech Assigned", "Tech Working on It"],
    4: ["Complete, waiting to close"],
  };
  const stages = new Set<number>();
  for (const item of buildSeedQueue()) {
    if (!item.workOrder || item.status !== "Converted to WO") continue;
    stages.add(item.workOrder.stageIndex);
    assert.ok(allowed[item.workOrder.stageIndex]!.includes(item.workOrder.woStatus as string), item.id);
  }
  assert.deepEqual([...stages].sort(), [0, 1, 2, 3]);
});
