import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ActionCenterView } from "../../apps/frontend/src/components/ActionCenterView";
import { IncidentReviewPanel } from "../../apps/frontend/src/components/IncidentReviewPanel";
import { ResponderDashboard } from "../../apps/frontend/src/components/ResponderDashboard";
import { mapStoredIncidentToUi } from "../../apps/frontend/src/services/api";

const incident = mapStoredIncidentToUi({
  id: "LB-REVIEW", ownerId: "reporter", title: "Flood report", domain: "disaster", priority: "high",
  status: "ready", summary: "Water rising", immediateGuidance: [], missingInformation: [], warnings: [],
  aiStatus: "fallback", processingMs: 1, createdAt: "2026-12-08T10:00:00Z", updatedAt: "2026-12-08T10:00:00Z",
  evidence: [], facts: [], contradictions: [], reviewStatus: "responded",
  responses: [{ id: "reply-1", responderId: "responder", message: "Please confirm the location.", createdAt: "2026-12-08T10:01:00Z" }],
  actions: [{ id: "action-1", type: "rescue_request", priority: 1, reason: "Flooding", sensitive: true, status: "pending_approval", lifecycleStatus: "AWAITING_APPROVAL", auditTrail: [] }],
});
const noop = () => undefined;

describe("User and responder workspace permissions", () => {
  it("shows the user responder replies without response or approval controls", () => {
    const userHtml = renderToStaticMarkup(createElement(IncidentReviewPanel, { incident, isResponder: false, onUpdated: noop }));
    expect(userHtml).toContain("Please confirm the location.");
    expect(userHtml).not.toContain("<textarea");
    expect(userHtml).not.toContain("Approve incident");
    const responderHtml = renderToStaticMarkup(createElement(IncidentReviewPanel, { incident, isResponder: true, onUpdated: noop }));
    expect(responderHtml).toContain("Send response");
    expect(responderHtml).toContain("Approve incident");
  });

  it("only exposes action management controls to responders", () => {
    const props = { incidents: [incident], onApproveAction: noop };
    expect(renderToStaticMarkup(createElement(ActionCenterView, { ...props, canManage: false }))).not.toContain("Approve &amp; Prepare");
    expect(renderToStaticMarkup(createElement(ActionCenterView, { ...props, canManage: true }))).toContain("Approve &amp; Prepare");
  });

  it("shows the review queue and does not claim offline incidents were submitted", () => {
    const html = renderToStaticMarkup(createElement(ResponderDashboard, { incidents: [incident], onViewIncident: noop, loading: false, error: false, onRefresh: noop }));
    expect(html).toContain("Flood report");
    expect(html).toContain("awaiting approval");
    const localHtml = renderToStaticMarkup(createElement(IncidentReviewPanel, { incident: { ...incident, isLocalOnly: true }, isResponder: false, onUpdated: noop }));
    expect(localHtml).toContain("Not submitted");
    expect(localHtml).not.toContain("Your incident has been submitted");
  });
});
