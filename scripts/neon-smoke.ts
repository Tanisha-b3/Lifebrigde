import { PersistentIncidentRepository } from "../apps/backend/src/repositories/persistent.repository";
import { PostgresStore } from "../apps/backend/src/repositories/postgres.store";

const store = new PostgresStore(process.env.DATABASE_URL!, 1);
const a = new PersistentIncidentRepository(store);
await a.hydrate();
a.savePlan({ incidentId: "LB-SMOKE001", ownerId: "smoke", actions: [] });
a.saveExecution("LB-SMOKE001:x", { ok: true });
await a.flush();

const b = new PersistentIncidentRepository(store);
const n = await b.hydrate();
console.log("records reloaded:", n, "| plan survives restart:", b.getPlan("LB-SMOKE001")?.ownerId === "smoke",
  "| execution survives:", !!b.getExecution("LB-SMOKE001:x"));

b.deleteIncident("LB-SMOKE001");
await store.remove("execution", "LB-SMOKE001:x");
await b.flush();
const c = new PersistentIncidentRepository(store);
console.log("after cleanup, plan present:", !!(await c.hydrate(), c.getPlan("LB-SMOKE001")));
