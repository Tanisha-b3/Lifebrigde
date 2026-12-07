import { IncomingMessage, ServerResponse, type OutgoingHttpHeaders } from "node:http";
import { Socket } from "node:net";
import { describe, expect, it } from "vitest";
import { createApp } from "../../apps/backend/src/app";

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

    const signupCitizen = await invokeApp(app, "POST", "/api/v1/auth/signup", {
      body: { name: "Meera", email: "meera-inproc@example.com", password: "password123", role: "citizen" },
    });
    expect(signupCitizen.status).toBe(201);
    const citizenToken = (signupCitizen.body as { token: string }).token;

    const signupOther = await invokeApp(app, "POST", "/api/v1/auth/signup", {
      body: { name: "Rohan", email: "rohan-inproc@example.com", password: "password123", role: "citizen" },
    });
    const otherToken = (signupOther.body as { token: string }).token;

    const signupResp = await invokeApp(app, "POST", "/api/v1/auth/signup", {
      body: { name: "Officer", email: "officer-inproc@example.com", password: "password123", role: "responder" },
    });
    const responderToken = (signupResp.body as { token: string }).token;

    const created = await invokeApp(app, "POST", "/api/v1/incidents", {
      headers: { authorization: `Bearer ${citizenToken}` },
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

    // RBAC: Citizen cannot approve responder-only action, responder can
    const responderAction = incident.actions.find((a) => a.requiresRole === "responder") ?? incident.actions[0];
    expect(responderAction).toBeDefined();
    if (responderAction && responderAction.requiresRole === "responder") {
      const citizenApprove = await invokeApp(
        app,
        "POST",
        `/api/v1/actions/${responderAction.id}/approve`,
        { headers: { authorization: `Bearer ${citizenToken}` }, body: {} },
      );
      expect(citizenApprove.status).toBe(403);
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
