import { EventEmitter } from "node:events";

export type AnalysisStageName =
  | "intent"
  | "extraction"
  | "risk"
  | "evidence"
  | "contradictions"
  | "actions"
  | "completed"
  | "failed"
  | "cancelled";

export interface AnalysisStageEvent {
  id: number;
  incidentId: string;
  event: "analysis.stage" | "analysis.completed" | "analysis.failed" | "analysis.cancelled";
  stage: AnalysisStageName;
  status: "running" | "completed" | "failed" | "cancelled";
  durationMs?: number;
  message?: string;
  timestamp: string;
}

/**
 * Manages real-time SSE progress streams, event replay buffers, and server-side cancellation.
 */
export class IncidentEventService {
  private emitter = new EventEmitter();
  private history = new Map<string, AnalysisStageEvent[]>();
  private controllers = new Map<string, AbortController>();
  private seq = 0;

  registerCancellation(incidentId: string): AbortController {
    const controller = new AbortController();
    this.controllers.set(incidentId, controller);
    return controller;
  }

  cancel(incidentId: string): boolean {
    const controller = this.controllers.get(incidentId);
    if (!controller) return false;
    controller.abort();
    this.publish(incidentId, {
      event: "analysis.cancelled",
      stage: "cancelled",
      status: "cancelled",
      message: "Analysis cancelled by user request.",
    });
    this.controllers.delete(incidentId);
    return true;
  }

  clearController(incidentId: string) {
    this.controllers.delete(incidentId);
  }

  publish(
    incidentId: string,
    payload: Omit<AnalysisStageEvent, "id" | "incidentId" | "timestamp">,
  ): AnalysisStageEvent {
    const evt: AnalysisStageEvent = {
      id: ++this.seq,
      incidentId,
      timestamp: new Date().toISOString(),
      ...payload,
    };
    const list = this.history.get(incidentId) ?? [];
    list.push(evt);
    this.history.set(incidentId, list.slice(-50));
    this.emitter.emit(incidentId, evt);
    return evt;
  }

  getReplay(incidentId: string, lastEventId?: number): AnalysisStageEvent[] {
    const list = this.history.get(incidentId) ?? [];
    if (lastEventId === undefined || Number.isNaN(lastEventId)) return list;
    return list.filter((e) => e.id > lastEventId);
  }

  subscribe(incidentId: string, listener: (evt: AnalysisStageEvent) => void): () => void {
    this.emitter.on(incidentId, listener);
    return () => this.emitter.off(incidentId, listener);
  }
}
