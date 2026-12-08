import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ACTION_ADAPTERS } from "../../apps/backend/src/adapters/actions/action-adapter";
import { LocalDevStorageAdapter } from "../../apps/backend/src/adapters/storage/storage.adapter";
import { IncidentEventService } from "../../apps/backend/src/events/incident-events.service";
import { InMemoryIncidentRepository } from "../../apps/backend/src/repositories/incident.repository";
import { ActionLifecycleService, InvalidStateTransitionError } from "../../apps/backend/src/services/action-lifecycle.service";
import { ForbiddenError } from "../../apps/backend/src/services/action.service";

function seedIncident(repo: InMemoryIncidentRepository) {
  repo.saveIncident({
    id: "LB-TEST-1",
    ownerId: "user-1",
    title: "Chest pain emergency",
    domain: "medical",
    priority: "urgent",
    status: "ready",
    location: "Bengaluru",
    summary: "Chest pain with sweating",
    immediateGuidance: ["Call 112"],
    missingInformation: [],
    warnings: [],
    aiStatus: "ok",
    processingMs: 120,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    evidence: [],
    facts: [
      {
        id: "fact-1",
        incidentId: "LB-TEST-1",
        fact: "Patient takes Metformin 500mg",
        source: "User report",
        verification_status: "user_reported",
        independently_verified: false,
        requires_review: true,
        version: 1,
        userCorrected: false,
        updatedAt: new Date().toISOString(),
      },
    ],
    contradictions: [],
    actions: [
      {
        id: "act-1",
        incidentId: "LB-TEST-1",
        type: "emergency_call",
        priority: 1,
        reason: "Urgent symptoms",
        sensitive: true,
        status: "pending_approval",
        lifecycleStatus: "AWAITING_APPROVAL",
        version: 1,
        auditTrail: [],
      },
    ],
  });
}

describe("ActionLifecycleService & allowlisted adapters", () => {
  it("requires approval before executing a sensitive action", async () => {
    const repo = new InMemoryIncidentRepository();
    seedIncident(repo);
    const svc = new ActionLifecycleService(repo);
    await expect(svc.execute("act-1", { userId: "responder-1", role: "responder" })).rejects.toThrow(
      InvalidStateTransitionError,
    );
  });

  it("blocks another user from approving or executing", () => {
    const repo = new InMemoryIncidentRepository();
    seedIncident(repo);
    const svc = new ActionLifecycleService(repo);
    expect(() => svc.approve("act-1", { userId: "user-2", role: "user" })).toThrow(ForbiddenError);
  });

  it("approves, executes once, and prevents duplicate execution via idempotency key", async () => {
    const repo = new InMemoryIncidentRepository();
    seedIncident(repo);
    const svc = new ActionLifecycleService(repo);
    const principal = { userId: "responder-1", role: "responder" as const };

    const approved = svc.approve("act-1", principal);
    expect(approved.lifecycleStatus).toBe("APPROVED");

    const first = await svc.execute("act-1", principal, "idem-123");
    expect(first.duplicate).toBe(false);
    expect(first.action.lifecycleStatus).toBe("COMPLETED");

    const second = await svc.execute("act-1", principal, "idem-123");
    expect(second.duplicate).toBe(true);
  });

  it("invalidates prior approval when an underlying fact is corrected", () => {
    const repo = new InMemoryIncidentRepository();
    seedIncident(repo);
    const svc = new ActionLifecycleService(repo);
    const principal = { userId: "responder-1", role: "responder" as const };

    svc.approve("act-1", principal);
    const updated = repo.updateFact("fact-1", "Patient takes Metformin 1000mg", "user-1");
    expect(updated?.version).toBe(2);
    expect(repo.findAction("act-1")?.action.lifecycleStatus).toBe("EXPIRED");
  });

  it("never claims external dispatch in allowlisted adapters", async () => {
    const adapter = ACTION_ADAPTERS.get("emergency_call")!;
    const res = await adapter.execute({
      incidentId: "LB-1",
      actionId: "act-1",
      actorId: "user-1",
      idempotencyKey: "k-1",
    });
    expect(res.output?.dispatched).toBe(false);
  });
});

describe("IncidentEventService (SSE replay & cancellation)", () => {
  it("replays events after Last-Event-ID and cancels active runs", () => {
    const events = new IncidentEventService();
    const ctrl = events.registerCancellation("LB-SSE-1");
    const e1 = events.publish("LB-SSE-1", { event: "analysis.stage", stage: "intent", status: "completed" });
    events.publish("LB-SSE-1", { event: "analysis.stage", stage: "extraction", status: "running" });

    const replay = events.getReplay("LB-SSE-1", e1.id);
    expect(replay).toHaveLength(1);
    expect(replay[0]?.stage).toBe("extraction");

    expect(events.cancel("LB-SSE-1")).toBe(true);
    expect(ctrl.signal.aborted).toBe(true);
  });
});

describe("LocalDevStorageAdapter", () => {
  it("stores objects outside DB with sha256 and blocks path traversal", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "lb-storage-"));
    try {
      const storage = new LocalDevStorageAdapter(dir);
      const meta = await storage.putObject({
        incidentId: "LB-1",
        fileName: "report.pdf",
        mimeType: "application/pdf",
        data: Buffer.from("%PDF-1.4 test"),
      });
      expect(meta.sha256).toHaveLength(64);
      const loaded = await storage.getObject(meta.storageKey);
      expect(loaded.toString()).toContain("%PDF-1.4");
      await expect(storage.getObject("../../etc/passwd")).rejects.toThrow();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
