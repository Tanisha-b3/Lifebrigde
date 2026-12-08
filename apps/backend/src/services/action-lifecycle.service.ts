import { randomUUID } from "node:crypto";
import { ACTION_ADAPTERS } from "../adapters/actions/action-adapter";
import {
  InMemoryIncidentRepository,
  type ActionLifecycleStatus,
  type ManagedAction,
} from "../repositories/incident.repository";
import { ForbiddenError, NotFoundError, type Principal } from "./action.service";

export class InvalidStateTransitionError extends Error {}

export class ActionLifecycleService {
  constructor(private readonly repo: InMemoryIncidentRepository) {}

  private assertAuthorized(ownerId: string, principal: Principal | null): asserts principal is Principal {
    if (!principal || principal.role !== "responder") {
      throw new ForbiddenError("You are not permitted to manage actions");
    }
    if (ownerId !== principal.userId && principal.role !== "responder") {
      throw new ForbiddenError("This incident belongs to another user");
    }
  }

  private getOwnedAction(actionId: string, principal: Principal | null) {
    const found = this.repo.findAction(actionId);
    if (!found) throw new NotFoundError("Action not found");
    this.assertAuthorized(found.incident.ownerId, principal);
    return { ...found, actor: principal };
  }

  approve(actionId: string, principal: Principal | null, expectedVersion?: number): ManagedAction {
    const { incident, action, actor } = this.getOwnedAction(actionId, principal);
    if (expectedVersion !== undefined && action.version !== expectedVersion) {
      throw new InvalidStateTransitionError("Action version conflict; refresh and try again");
    }
    if (action.lifecycleStatus === "APPROVED" || action.lifecycleStatus === "COMPLETED") {
      return action;
    }
    if (
      action.lifecycleStatus !== "PROPOSED" &&
      action.lifecycleStatus !== "AWAITING_APPROVAL" &&
      action.lifecycleStatus !== "EXPIRED"
    ) {
      throw new InvalidStateTransitionError(`Cannot approve action in state ${action.lifecycleStatus}`);
    }

    const now = new Date().toISOString();
    action.lifecycleStatus = "APPROVED";
    action.status = "prepared";
    action.approvedBy = actor.userId;
    action.approvedAt = now;
    action.expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();
    action.version += 1;

    action.auditTrail.push({
      id: randomUUID(),
      incidentId: incident.id,
      actionId: action.id,
      event: "APPROVED",
      actor: actor.userId,
      detail: `Approved v${action.version} (expires ${action.expiresAt})`,
      createdAt: now,
    });
    this.repo.appendAudit({
      incidentId: incident.id,
      actionId: action.id,
      event: "ACTION_APPROVED",
      actor: actor.userId,
      detail: `type=${action.type} version=${action.version}`,
    });
    return action;
  }

  reject(actionId: string, principal: Principal | null, reason?: string): ManagedAction {
    const { incident, action, actor } = this.getOwnedAction(actionId, principal);
    if (action.lifecycleStatus === "COMPLETED" || action.lifecycleStatus === "EXECUTING") {
      throw new InvalidStateTransitionError(`Cannot reject action in state ${action.lifecycleStatus}`);
    }
    const now = new Date().toISOString();
    action.lifecycleStatus = "REJECTED";
    action.status = "blocked";
    action.version += 1;
    action.auditTrail.push({
      id: randomUUID(),
      incidentId: incident.id,
      actionId: action.id,
      event: "REJECTED",
      actor: actor.userId,
      detail: reason ?? "Rejected by user",
      createdAt: now,
    });
    return action;
  }

  async execute(actionId: string, principal: Principal | null, idempotencyKey?: string) {
    const { incident, action, actor } = this.getOwnedAction(actionId, principal);
    if (action.lifecycleStatus === "COMPLETED") {
      return {
        duplicate: true,
        action,
        result: { status: "COMPLETED", message: "Action already completed." },
      };
    }
    const key = idempotencyKey ?? `${incident.id}:${action.id}:v${action.version}`;
    const existing = this.repo.getExecution(key);
    if (existing) {
      return { duplicate: true, action, result: existing };
    }

    if (action.sensitive && action.lifecycleStatus !== "APPROVED") {
      action.status = "pending_approval";
      throw new InvalidStateTransitionError("Sensitive action requires human approval before execution (409)");
    }
    if (action.expiresAt && new Date(action.expiresAt).getTime() < Date.now()) {
      action.lifecycleStatus = "EXPIRED";
      action.status = action.sensitive ? "pending_approval" : "recommended";
      throw new InvalidStateTransitionError("Approval has expired; please re-approve (409)");
    }

    const adapter = ACTION_ADAPTERS.get(action.type);
    if (!adapter) {
      action.lifecycleStatus = "FAILED";
      throw new Error(`No allowlisted adapter registered for ${action.type}`);
    }

    const now = new Date().toISOString();
    action.lifecycleStatus = "EXECUTING";

    try {
      const ctx = {
        incidentId: incident.id,
        actionId: action.id,
        actorId: actor.userId,
        idempotencyKey: key,
        summary: incident.summary,
        location: incident.location,
      };
      adapter.validate(ctx);
      const res = await adapter.execute(ctx);
      const nextStatus: ActionLifecycleStatus = res.status === "COMPLETED" ? "COMPLETED" : "FAILED";
      action.lifecycleStatus = nextStatus;
      action.status = res.status === "COMPLETED" ? "prepared" : "blocked";
      action.version += 1;
      action.auditTrail.push({
        id: randomUUID(),
        incidentId: incident.id,
        actionId: action.id,
        event: nextStatus,
        actor: actor.userId,
        detail: res.message,
        createdAt: new Date().toISOString(),
      });
      this.repo.saveExecution(key, res);
      return { duplicate: false, action, result: res };
    } catch (err) {
      action.lifecycleStatus = "FAILED";
      action.auditTrail.push({
        id: randomUUID(),
        incidentId: incident.id,
        actionId: action.id,
        event: "FAILED",
        actor: actor.userId,
        detail: err instanceof Error ? err.message : "Execution error",
        createdAt: now,
      });
      throw err;
    }
  }

  async retry(actionId: string, principal: Principal | null) {
    const { action } = this.getOwnedAction(actionId, principal);
    if (action.lifecycleStatus !== "FAILED") {
      throw new InvalidStateTransitionError("Only FAILED actions can be retried");
    }
    action.lifecycleStatus = action.sensitive ? "APPROVED" : "PROPOSED";
    action.version += 1;
    return this.execute(actionId, principal);
  }
}
