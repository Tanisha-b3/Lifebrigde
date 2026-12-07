import type { Action } from "@lifebridge/shared";

export interface StoredPlan {
  incidentId: string;
  ownerId: string;
  actions: Action[];
}

export interface ActionRepository {
  savePlan(plan: StoredPlan): void;
  getPlan(incidentId: string): StoredPlan | undefined;
  getExecution(key: string): unknown;
  saveExecution(key: string, result: unknown): void;
}

/** Swap for a Firestore-backed implementation without touching services. */
export class InMemoryActionRepository implements ActionRepository {
  private plans = new Map<string, StoredPlan>();
  private executions = new Map<string, unknown>();
  savePlan(plan: StoredPlan) {
    this.plans.set(plan.incidentId, plan);
  }
  getPlan(id: string) {
    return this.plans.get(id);
  }
  getExecution(key: string) {
    return this.executions.get(key);
  }
  saveExecution(key: string, result: unknown) {
    this.executions.set(key, result);
  }
}
