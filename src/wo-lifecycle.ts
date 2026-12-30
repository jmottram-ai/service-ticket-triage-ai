/**
 * Single source of truth for repair-order lifecycle stages and work order statuses.
 * Advancing a stage updates the status; changing the status updates the stage.
 */

export const RO_STAGES = ["Intake", "Estimate", "Customer Approval", "Scheduled", "Invoiced"] as const;

export const WO_STATUSES = [
  "Waiting for Parts",
  "Waiting for Tech",
  "Waiting for Approval",
  "Tech Assigned",
  "Tech Working on It",
] as const;

export const WO_CLOSED_STATUS = "Completed";

export type WoStatus = (typeof WO_STATUSES)[number];
export type WoClosed = typeof WO_CLOSED_STATUS;

/** Status that belongs with a lifecycle stage, keeping a more specific current status when it still fits. */
export function statusForStage(stageIndex: number, current?: string | null): WoStatus | WoClosed {
  const i = Math.max(0, Math.min(4, Math.floor(Number(stageIndex) || 0)));
  // Invoiced means the work is done, but the work order stays open until someone closes it.
  if (i >= 4) return current === "Tech Assigned" ? "Tech Assigned" : "Tech Working on It";
  if (i <= 1) return "Waiting for Approval";
  if (i === 2) return current === "Waiting for Parts" ? "Waiting for Parts" : "Waiting for Tech";
  return current === "Tech Working on It" ? "Tech Working on It" : "Tech Assigned";
}

/** Lifecycle stage that belongs with a work order status. */
export function stageForStatus(status: string | null | undefined, currentStage = 0): number {
  const stage = Math.max(0, Math.min(4, Math.floor(Number(currentStage) || 0)));
  if (status === "Completed") return 4;
  if (status === "Waiting for Approval") return stage <= 1 ? stage : 1;
  if (status === "Waiting for Tech" || status === "Waiting for Parts") return 2;
  if (status === "Tech Assigned" || status === "Tech Working on It") return 3;
  return stage;
}

export function applyAdvance(stageIndex: number, woStatus?: string | null): { stageIndex: number; woStatus: WoStatus | WoClosed } {
  const next = Math.min((Number(stageIndex) || 0) + 1, 4);
  return { stageIndex: next, woStatus: statusForStage(next, woStatus) };
}

export function applyStatus(status: string, stageIndex: number): { stageIndex: number; woStatus: string } {
  return { stageIndex: stageForStatus(status, stageIndex), woStatus: status };
}
