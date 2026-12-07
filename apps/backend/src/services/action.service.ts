import { randomUUID } from "node:crypto";
import type { Action, Priority } from "@lifebridge/shared";
import type { PlannedAction } from "../domains/adapters";
import type { ActionRepository } from "../repositories/memory.repository";

export type Role = "citizen" | "responder" | "viewer";
export interface Principal {
  userId: string;
  role: Role;
}

export class ForbiddenError extends Error {}
export class NotFoundError extends Error {}

export function buildActions(planned: PlannedAction[]): Action[] {
  return planned.map((p, i) => ({
    id: randomUUID(),
    type: p.type,
    priority: i + 1,
    reason: p.reason,
    sensitive: p.sensitive,
    status: p.sensitive ? "pending_approval" : "recommended",
  }));
}

export interface ExecutionResult {
  actionId: string;
  status: "prepared";
  duplicate: boolean;
  /** Honest wording: we prepare actions; we never claim services were dispatched. */
  message: string;
}

export class ActionService {
  constructor(private repo: ActionRepository) {}

  /** Executes a sensitive action only after an explicit, authorised, idempotent approval. */
  approve(args: {
    incidentId: string;
    actionId: string;
    principal: Principal | null;
  }): ExecutionResult {
    const { principal } = args;
    if (!principal || principal.role === "viewer") {
      throw new ForbiddenError("You are not permitted to approve actions");
    }
    const plan = this.repo.getPlan(args.incidentId);
    if (!plan) throw new NotFoundError("Incident not found");
    if (plan.ownerId !== principal.userId && principal.role !== "responder") {
      throw new ForbiddenError("This incident belongs to another user");
    }
    const action = plan.actions.find((a) => a.id === args.actionId);
    if (!action) throw new NotFoundError("Action not found");

    const execKey = `${args.incidentId}:${args.actionId}`;
    const previous = this.repo.getExecution(execKey) as ExecutionResult | undefined;
    if (previous) return { ...previous, duplicate: true };

    action.status = "prepared";
    const result: ExecutionResult = {
      actionId: action.id,
      status: "prepared",
      duplicate: false,
      message:
        action.type === "emergency_call"
          ? "Ready to call 112. Please place the call yourself; LifeBridge has not contacted anyone."
          : "Prepared for hand-off. LifeBridge has not sent this to any external service.",
    };
    this.repo.saveExecution(execKey, result);
    return result;
  }
}

export function priorityLabel(p: Priority): string {
  return p.toUpperCase();
}
