import { randomUUID } from "node:crypto";
import type { Action, Domain, Fact, Priority } from "@lifebridge/shared";
import type { ActionRepository, StoredPlan } from "./memory.repository";

export type ActionLifecycleStatus =
  | "PROPOSED"
  | "AWAITING_APPROVAL"
  | "APPROVED"
  | "EXECUTING"
  | "COMPLETED"
  | "FAILED"
  | "REJECTED"
  | "EXPIRED"
  | "OUTCOME_UNKNOWN";

export interface StoredAuditEntry {
  id: string;
  incidentId?: string;
  actionId?: string;
  event: string;
  actor: string;
  detail: string;
  createdAt: string;
}

export interface StoredFact extends Fact {
  id: string;
  incidentId: string;
  version: number;
  userCorrected: boolean;
  updatedAt: string;
}

export interface StoredContradiction {
  id: string;
  incidentId: string;
  key: string;
  claims: { value: string; source: string }[];
  resolutionStatus: "unresolved" | "resolved_by_user";
  resolvedNote?: string;
  resolvedBy?: string;
  updatedAt: string;
}

export interface StoredEvidence {
  id: string;
  incidentId: string;
  kind: "text" | "image" | "document" | "audio" | "external";
  title: string;
  content?: string;
  mimeType?: string;
  storageKey?: string;
  sizeBytes?: number;
  sourceLabel: string;
  createdAt: string;
}

export interface ManagedAction extends Action {
  incidentId: string;
  lifecycleStatus: ActionLifecycleStatus;
  version: number;
  approvedBy?: string;
  approvedAt?: string;
  expiresAt?: string;
  auditTrail: StoredAuditEntry[];
}

export interface StoredIncident {
  id: string;
  ownerId: string;
  title: string;
  domain: Domain;
  priority: Priority;
  status: "open" | "analyzing" | "ready" | "cancelled" | "failed";
  location?: string;
  summary: string;
  immediateGuidance: string[];
  missingInformation: string[];
  warnings: string[];
  aiStatus: "ok" | "fallback";
  processingMs: number;
  createdAt: string;
  updatedAt: string;
  evidence: StoredEvidence[];
  facts: StoredFact[];
  contradictions: StoredContradiction[];
  actions: ManagedAction[];
  reviewStatus?: "pending" | "responded" | "approved";
  responses?: { id: string; responderId: string; message: string; createdAt: string }[];
  approvedBy?: string;
  approvedAt?: string;
}

export function mapActionToLifecycle(a: Action): ActionLifecycleStatus {
  if (a.status === "prepared") return "COMPLETED";
  if (a.status === "pending_approval") return "AWAITING_APPROVAL";
  return "PROPOSED";
}

/**
 * Full incident repository extending ActionRepository for backward compatibility.
 * Designed with clean methods matching Prisma/PostgreSQL persistence boundaries.
 */
export class InMemoryIncidentRepository implements ActionRepository {
  protected incidents = new Map<string, StoredIncident>();
  protected plans = new Map<string, StoredPlan>();
  protected executions = new Map<string, unknown>();
  protected auditLogs: StoredAuditEntry[] = [];

  savePlan(plan: StoredPlan) {
    this.plans.set(plan.incidentId, plan);
  }

  getPlan(incidentId: string) {
    return this.plans.get(incidentId);
  }

  getExecution(key: string) {
    return this.executions.get(key);
  }

  saveExecution(key: string, result: unknown) {
    this.executions.set(key, result);
  }

  saveIncident(inc: StoredIncident) {
    this.incidents.set(inc.id, inc);
    this.savePlan({
      incidentId: inc.id,
      ownerId: inc.ownerId,
      actions: inc.actions,
    });
  }

  getIncident(id: string): StoredIncident | undefined {
    return this.incidents.get(id);
  }

  listIncidents(opts?: { ownerId?: string; role?: string; limit?: number; offset?: number }) {
    const all = Array.from(this.incidents.values())
      .filter((i) => !opts?.ownerId || opts.role === "responder" || i.ownerId === opts.ownerId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const offset = opts?.offset ?? 0;
    const limit = opts?.limit ?? 20;
    return { items: all.slice(offset, offset + limit), total: all.length };
  }

  deleteIncident(id: string): boolean {
    this.plans.delete(id);
    return this.incidents.delete(id);
  }

  findAction(actionId: string): { incident: StoredIncident; action: ManagedAction } | undefined {
    for (const incident of this.incidents.values()) {
      const action = incident.actions.find((a) => a.id === actionId);
      if (action) return { incident, action };
    }
    return undefined;
  }

  listActions(opts?: { ownerId?: string; role?: string; status?: ActionLifecycleStatus }) {
    const rows: (ManagedAction & { incidentTitle: string })[] = [];
    for (const inc of this.incidents.values()) {
      if (opts?.ownerId && opts.role !== "responder" && inc.ownerId !== opts.ownerId) {
        continue;
      }
      for (const action of inc.actions) {
        if (opts?.status && action.lifecycleStatus !== opts.status) continue;
        rows.push({ ...action, incidentTitle: inc.title });
      }
    }
    return rows;
  }

  updateFact(factId: string, newFactText: string, actor: string): StoredFact | undefined {
    for (const inc of this.incidents.values()) {
      const fact = inc.facts.find((f) => f.id === factId);
      if (!fact) continue;
      fact.fact = newFactText;
      fact.version += 1;
      fact.userCorrected = true;
      fact.requires_review = false;
      fact.updatedAt = new Date().toISOString();

      // Invalidate any pending/approved sensitive actions that haven't completed yet
      for (const action of inc.actions) {
        if (action.lifecycleStatus === "APPROVED" && action.sensitive) {
          action.lifecycleStatus = "EXPIRED";
          action.version += 1;
          action.auditTrail.push({
            id: randomUUID(),
            incidentId: inc.id,
            actionId: action.id,
            event: "APPROVAL_INVALIDATED",
            actor,
            detail: `Fact ${factId} corrected; prior approval expired.`,
            createdAt: new Date().toISOString(),
          });
        }
      }

      this.appendAudit({
        incidentId: inc.id,
        event: "FACT_CORRECTED",
        actor,
        detail: `Updated fact ${factId} to v${fact.version}`,
      });
      return fact;
    }
    return undefined;
  }

  resolveContradiction(contradictionId: string, note: string, actor: string): StoredContradiction | undefined {
    for (const inc of this.incidents.values()) {
      const con = inc.contradictions.find((c) => c.id === contradictionId);
      if (!con) continue;
      con.resolutionStatus = "resolved_by_user";
      con.resolvedNote = note;
      con.resolvedBy = actor;
      con.updatedAt = new Date().toISOString();
      this.appendAudit({
        incidentId: inc.id,
        event: "CONTRADICTION_RESOLVED",
        actor,
        detail: `Resolved ${con.key}: ${note}`,
      });
      return con;
    }
    return undefined;
  }

  appendAudit(entry: Omit<StoredAuditEntry, "id" | "createdAt">) {
    const full: StoredAuditEntry = {
      id: randomUUID(),
      ...entry,
      createdAt: new Date().toISOString(),
    };
    this.auditLogs.push(full);
    return full;
  }

  getAuditLogs(limit = 50) {
    return this.auditLogs.slice(-limit).reverse();
  }
}
