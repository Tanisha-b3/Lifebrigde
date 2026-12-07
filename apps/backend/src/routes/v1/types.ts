import type { IncidentEventService } from "../../events/incident-events.service";
import type { InMemoryIncidentRepository, StoredIncident } from "../../repositories/incident.repository";
import type { ActionLifecycleService } from "../../services/action-lifecycle.service";
import { ForbiddenError, NotFoundError, type Principal } from "../../services/action.service";
import type { AssistantService } from "../../services/assistant.service";
import type { LiveContextService } from "../../services/live-context.service";
import type { Orchestrator } from "../../services/orchestrator.service";

export interface V1RouterDeps {
  orchestrator: Orchestrator;
  repo: InMemoryIncidentRepository;
  events: IncidentEventService;
  lifecycle: ActionLifecycleService;
  assistant: AssistantService;
  liveContext: LiveContextService;
}

/**
 * Fetches an incident and enforces object-level authorization (owner or responder).
 */
export function getAuthorizedIncident(
  repo: InMemoryIncidentRepository,
  incidentId: string,
  principal: Principal | null | undefined,
): StoredIncident {
  const inc = repo.getIncident(incidentId);
  if (!inc) throw new NotFoundError("Incident not found");
  if (inc.ownerId !== principal?.userId && principal?.role !== "responder") {
    throw new ForbiddenError("You do not have access to this incident");
  }
  return inc;
}
