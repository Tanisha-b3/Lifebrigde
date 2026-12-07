import { createHash } from "node:crypto";
import type { ActionRepository, StoredPlan } from "./memory.repository";
import {
  InMemoryIncidentRepository,
  type StoredAuditEntry,
  type StoredIncident,
} from "./incident.repository";
import type { PostgresStore, StateKind, StateRow } from "./postgres.store";
import type { UserAccount } from "../services/auth.service";

const hash = (v: unknown) => createHash("sha1").update(JSON.stringify(v)).digest("hex");

/**
 * In-memory repository (fast, synchronous API used by services) backed by Postgres.
 * State is loaded on startup and changed records are flushed periodically and on shutdown.
 * Records are mutated in place by services, so changes are detected by content hash.
 */
export class PersistentIncidentRepository extends InMemoryIncidentRepository implements ActionRepository {
  private lastSaved = new Map<string, string>();
  private users = new Map<string, UserAccount>();
  private timer: NodeJS.Timeout | undefined;
  private flushing = false;

  constructor(
    private store: PostgresStore,
    private log: (msg: string) => void = console.error,
  ) {
    super();
  }

  async hydrate(): Promise<number> {
    await this.store.init();
    await this.store.purgeExpired();
    const rows = await this.store.loadAll();
    for (const r of rows) {
      if (r.kind === "incident") this.incidents.set(r.id, r.data as StoredIncident);
      else if (r.kind === "plan") this.plans.set(r.id, r.data as StoredPlan);
      else if (r.kind === "execution") this.executions.set(r.id, r.data);
      else if (r.kind === "audit") this.auditLogs.push(r.data as StoredAuditEntry);
      else if (r.kind === "user") {
        const u = r.data as UserAccount;
        this.users.set(u.email, u);
      }
      this.lastSaved.set(`${r.kind}:${r.id}`, hash(r.data));
    }
    return rows.length;
  }

  start(intervalMs = 2000): void {
    this.timer = setInterval(() => {
      this.flush().catch(() => this.log("persistence flush failed; will retry"));
    }, intervalMs);
    this.timer.unref();
  }

  async stop(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await this.flush();
  }

  private snapshot(): Map<string, StateRow> {
    const out = new Map<string, StateRow>();
    const add = (kind: StateKind, id: string, data: unknown) => out.set(`${kind}:${id}`, { kind, id, data });
    for (const [id, d] of this.incidents) add("incident", id, d);
    for (const [id, d] of this.plans) add("plan", id, d);
    for (const [id, d] of this.executions) add("execution", id, d);
    for (const d of this.auditLogs) add("audit", d.id, d);
    for (const u of this.users.values()) add("user", u.id, u);
    return out;
  }

  listUsers(): UserAccount[] {
    return Array.from(this.users.values());
  }

  saveUser(user: UserAccount): void {
    this.users.set(user.email, user);
    void this.flush().catch(() => this.log("user persistence flush failed; will retry"));
  }

  override saveIncident(incident: StoredIncident): void {
    super.saveIncident(incident);
    void this.flush().catch(() => this.log("incident persistence flush failed; will retry"));
  }

  async flush(): Promise<void> {
    if (this.flushing) return;
    this.flushing = true;
    try {
      const current = this.snapshot();
      const writes: Promise<void>[] = [];
      for (const [key, row] of current) {
        const h = hash(row.data);
        if (this.lastSaved.get(key) === h) continue;
        writes.push(this.store.upsert(row).then(() => void this.lastSaved.set(key, h)));
      }
      for (const key of [...this.lastSaved.keys()]) {
        if (current.has(key)) continue;
        const [kind, ...rest] = key.split(":");
        if (kind === "audit") continue;
        writes.push(
          this.store.remove(kind as StateKind, rest.join(":")).then(() => void this.lastSaved.delete(key)),
        );
      }
      await Promise.all(writes);
    } finally {
      this.flushing = false;
    }
  }
}
