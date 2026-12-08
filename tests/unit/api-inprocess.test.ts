import { IncomingMessage, ServerResponse, type OutgoingHttpHeaders } from "node:http";
import { Socket } from "node:net";
import { describe, expect, it } from "vitest";
import { createApp } from "../../apps/backend/src/app";
import { InMemoryIncidentRepository } from "../../apps/backend/src/repositories/incident.repository";

interface InProcessResponse {
  status: number;
  headers: OutgoingHttpHeaders;
  body: unknown;
}

function invokeApp(
  app: ReturnType<typeof createApp>,
  method: string,
  url: string,
  opts?: { body?: unknown; headers?: Record<string, string> },
): Promise<InProcessResponse> {
  return new Promise((resolve, reject) => {
    const socket = new Socket();
    Object.defineProperty(socket, "remoteAddress", { value: "127.0.0.1" });
    const req = new IncomingMessage(socket);
    req.method = method;
    req.url = url;
    const payload = opts?.body !== undefined ? JSON.stringify(opts.body) : null;
    req.headers = {
      host: "localhost:8787",
      ...(payload !== null
        ? {
            "content-type": "application/json",
            "content-length": String(Buffer.byteLength(payload)),
          }
        : {}),
      ...opts?.headers,
    };

    const res = new ServerResponse(req);
    const chunks: Buffer[] = [];
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    res.write = ((chunk: unknown, ...rest: unknown[]) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      return (origWrite as (...args: unknown[]) => boolean)(chunk, ...rest);
    }) as typeof res.write;

    res.end = ((chunk?: unknown, ...rest: unknown[]) => {
      if (chunk && typeof chunk !== "function") {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      }
      const raw = Buffer.concat(chunks).toString("utf8");
      let parsed: unknown = raw;
      try {
        parsed = raw ? JSON.parse(raw) : null;
      } catch {
        // leave as string
      }
      resolve({
        status: res.statusCode,
        headers: res.getHeaders(),
        body: parsed,
      });
      return (origEnd as (...args: unknown[]) => ServerResponse)(chunk, ...rest);
    }) as typeof res.end;

    const handler = app as unknown as (
      r: IncomingMessage,
      s: ServerResponse,
      next: (err?: unknown) => void,
    ) => void;
    handler(req, res, (err?: unknown) => {
      if (err) reject(err);
    });

    if (payload !== null) {
      req.push(payload);
    }
    req.push(null);
  });
}

describe("In-process Express API integration (auth, ownership, RBAC, metrics)", () => {
  const app = createApp({
    config: { allowedOrigin: "http://localhost:5173" },
    model: null,
    rateLimitMax: 1000,
  });

  it("lets a user create an incident and a responder reply then approve, with account isolation", async () => {
    const repo = new InMemoryIncidentRepository();
    const workflowApp = createApp({ config: { allowedOrigin: "http://localhost" }, model: null, repo, rateLimitMax: 1000 });
    async function signup(name: string, role: "user" | "responder") {
      const result = await invokeApp(workflowApp, "POST", "/api/v1/auth/signup", {
        body: { name, email: `${name}@example.com`, password: "password123", role },
      });
      expect(result.status).toBe(201);
      const account = result.body as { token: string; user: { id: string; role: string } };
      expect(account.user.role).toBe(role);
      return { headers: { authorization: `Bearer ${account.token}` }, id: account.user.id };
    }
    const user = await signup("reporter", "user");
    const other = await signup("other", "user");
    const responder = await signup("responder", "responder");
    const body = { text: "Flood water rising near my home", consentToProcess: true, location: "Chennai" };
    expect((await invokeApp(workflowApp, "POST", "/api/v1/incidents", { body })).status).toBe(401);
    expect((await invokeApp(workflowApp, "POST", "/api/v1/incidents", { ...responder, body })).status).toBe(403);
    expect((await invokeApp(workflowApp, "POST", "/api/incidents/analyze", { ...responder, body })).status).toBe(403);
    const created = await invokeApp(workflowApp, "POST", "/api/v1/incidents", { ...user, body });
    expect(created.status).toBe(201);
    const id = (created.body as { incident_id: string }).incident_id;
    const path = `/api/v1/incidents/${id}`;
    expect(repo.getIncident(id)?.reviewStatus).toBe("pending");
    expect((await invokeApp(workflowApp, "GET", path, other)).status).toBe(403);
    const ownList = await invokeApp(workflowApp, "GET", "/api/v1/incidents", user);
    expect((ownList.body as { total: number }).total).toBe(1);
    const otherList = await invokeApp(workflowApp, "GET", "/api/v1/incidents", other);
    expect((otherList.body as { total: number }).total).toBe(0);
    const queue = await invokeApp(workflowApp, "GET", "/api/v1/incidents", responder);
    expect((queue.body as { items: { id: string }[] }).items.map((item) => item.id)).toContain(id);

    for (const operation of ["responses", "approve"]) {
      expect((await invokeApp(workflowApp, "POST", `${path}/${operation}`, { ...user, body: { message: "Self approval" } })).status).toBe(403);
      expect((await invokeApp(workflowApp, "POST", `${path}/${operation}`, { body: { message: "Anonymous" } })).status).toBe(401);
    }
    const actionId = repo.getIncident(id)!.actions[0]!.id;
    for (const operation of ["approve", "execute", "reject", "retry"]) {
      expect((await invokeApp(workflowApp, "POST", `/api/v1/actions/${actionId}/${operation}`, { ...user, body: {} })).status).toBe(403);
    }
    expect((await invokeApp(workflowApp, "POST", `${path}/approve`, { ...responder, body: {} })).status).toBe(409);
    for (const message of ["   ", "x".repeat(2001)]) {
      expect((await invokeApp(workflowApp, "POST", `${path}/responses`, { ...responder, body: { message } })).status).toBe(400);
    }
    const response = await invokeApp(workflowApp, "POST", `${path}/responses`, { ...responder, body: { message: "  I have reviewed your incident. Please share your exact location.  " } });
    expect(response.status).toBe(201);
    expect(repo.getIncident(id)).toMatchObject({ reviewStatus: "responded", responses: [{ responderId: responder.id, message: "I have reviewed your incident. Please share your exact location." }] });
    const approved = await invokeApp(workflowApp, "POST", `${path}/approve`, { ...responder, body: {} });
    expect(approved.status).toBe(200);
    expect(repo.getIncident(id)).toMatchObject({ reviewStatus: "approved", approvedBy: responder.id, approvedAt: expect.any(String) });
    expect((await invokeApp(workflowApp, "GET", path, user)).body).toMatchObject({ reviewStatus: "approved", responses: [{ message: expect.stringContaining("reviewed your incident") }] });
    await invokeApp(workflowApp, "POST", `${path}/approve`, { ...responder, body: {} });
    expect(repo.getAuditLogs().filter((entry) => entry.event === "INCIDENT_APPROVED")).toHaveLength(1);
    expect((await invokeApp(workflowApp, "POST", "/api/v1/incidents/missing/responses", { ...responder, body: { message: "Reply" } })).status).toBe(404);
    const invalidRole = await invokeApp(workflowApp, "POST", "/api/v1/auth/signup", { body: { name: "Invalid", email: "invalid@example.com", password: "password123", role: "viewer" } });
    expect(invalidRole.status).toBe(400);
  });

  it("returns health status and root service info on GET / and GET /health", async () => {
    const rootRes = await invokeApp(app, "GET", "/");
    expect(rootRes.status).toBe(200);
    expect((rootRes.body as { service: string }).service).toBe("LifeBridge AI API");

    const res = await invokeApp(app, "GET", "/health");
    expect(res.status).toBe(200);
    expect((res.body as { status: string }).status).toBe("ok");
    expect(res.headers["x-powered-by"]).toBeUndefined();
    expect(res.headers["x-request-id"]).toBeTruthy();
  });

  it("enforces auth, flood escalation, cross-user ownership, RBAC, and AI metrics", async () => {
    const unauth = await invokeApp(app, "GET", "/api/v1/incidents");
    expect(unauth.status).toBe(401);

    const signupUser = await invokeApp(app, "POST", "/api/v1/auth/signup", {
      body: { name: "Meera", email: "meera-inproc@example.com", password: "password123", role: "user" },
    });
    expect(signupUser.status).toBe(201);
    const userToken = (signupUser.body as { token: string }).token;

    const signupOther = await invokeApp(app, "POST", "/api/v1/auth/signup", {
      body: { name: "Rohan", email: "rohan-inproc@example.com", password: "password123", role: "user" },
    });
    const otherToken = (signupOther.body as { token: string }).token;

    const signupResp = await invokeApp(app, "POST", "/api/v1/auth/signup", {
      body: { name: "Officer", email: "officer-inproc@example.com", password: "password123", role: "responder" },
    });
    const responderToken = (signupResp.body as { token: string }).token;

    const created = await invokeApp(app, "POST", "/api/v1/incidents", {
      headers: { authorization: `Bearer ${userToken}` },
      body: {
        text: "Four feet of water, three elderly residents and one infant stranded without electricity",
        location: "Velachery, Chennai",
        consentToProcess: true,
      },
    });
    expect(created.status).toBe(201);
    const incident = created.body as {
      id?: string;
      incident_id?: string;
      priority: string;
      actions: Array<{ id: string; requiresRole: string }>;
    };
    const incidentId = incident.id ?? incident.incident_id ?? "";
    expect(incidentId).toMatch(/^LB-/);
    expect(incident.priority).toBe("urgent");

    // Cross-user isolation: Rohan cannot view Meera's incident or leak it via AI copilot
    const forbiddenGet = await invokeApp(app, "GET", `/api/v1/incidents/${incidentId}`, {
      headers: { authorization: `Bearer ${otherToken}` },
    });
    expect([403, 404]).toContain(forbiddenGet.status);

    const forbiddenCopilot = await invokeApp(app, "POST", "/api/v1/ai/copilot", {
      headers: { authorization: `Bearer ${otherToken}` },
      body: {
        messages: [{ role: "user", content: "Summarize this incident" }],
        incidentId,
      },
    });
    expect([403, 404]).toContain(forbiddenCopilot.status);

    // RBAC: User cannot approve responder-only action, responder can
    const responderAction = incident.actions.find((a) => a.requiresRole === "responder") ?? incident.actions[0];
    expect(responderAction).toBeDefined();
    if (responderAction) {
      const userApprove = await invokeApp(
        app,
        "POST",
        `/api/v1/actions/${responderAction.id}/approve`,
        { headers: { authorization: `Bearer ${userToken}` }, body: {} },
      );
      expect(userApprove.status).toBe(403);
    }

    if (responderAction) {
      const respApprove = await invokeApp(
        app,
        "POST",
        `/api/v1/actions/${responderAction.id}/approve`,
        { headers: { authorization: `Bearer ${responderToken}` }, body: {} },
      );
      expect(respApprove.status).toBe(200);
    }

    // AI metrics endpoint returns tokenUsage
    const metrics = await invokeApp(app, "GET", "/api/v1/ai/metrics", {
      headers: { authorization: `Bearer ${responderToken}` },
    });
    expect(metrics.status).toBe(200);
    expect((metrics.body as { tokenUsage?: { calls: number } }).tokenUsage).toBeDefined();
  });
});
