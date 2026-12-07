import type { ActionType, Domain, Priority } from "@lifebridge/shared";

export interface PlannedAction {
  type: ActionType;
  reason: string;
  sensitive: boolean;
}

/** Domain-specific pieces only. The pipeline itself is shared by every domain. */
export interface DomainAdapter {
  domain: Domain;
  extractionHint: string;
  detect: RegExp;
  planActions(ctx: { priority: Priority; hasLocation: boolean }): PlannedAction[];
}

const medical: DomainAdapter = {
  domain: "medical",
  extractionHint:
    "medical emergency: symptoms, onset time, history, medications and dosage, age. Flag unreadable prescriptions.",
  detect: /pain|dard|chest|fever|bleed|medic|prescription|diabet|sugar|दर्द|दवा/i,
  planActions: ({ priority, hasLocation }) => [
    ...(priority === "urgent"
      ? [{ type: "emergency_call" as const, reason: "Reported signs match emergency indicators.", sensitive: true }]
      : []),
    { type: "generate_handover", reason: "Gives responders symptoms, history and missing information.", sensitive: false },
    {
      type: "find_facility",
      reason: hasLocation ? "Locate the nearest facility." : "Location needed to locate nearby facilities.",
      sensitive: false,
    },
    { type: "share_location", reason: "Helps responders reach the patient.", sensitive: true },
  ],
};

const disaster: DomainAdapter = {
  domain: "disaster",
  extractionHint:
    "natural disaster or rescue: hazards, number and vulnerability of people, location, water level, access routes.",
  detect: /flood|water|trapped|landslide|cyclone|rescue|earthquake|बाढ़|फंसे|phans/i,
  planActions: ({ priority }) => [
    ...(priority !== "routine"
      ? [{ type: "emergency_call" as const, reason: "People may be in danger.", sensitive: true }]
      : []),
    { type: "rescue_request", reason: "Prepare a structured rescue request for responders.", sensitive: true },
    { type: "generate_handover", reason: "Summarise hazards and people affected for rescue teams.", sensitive: false },
    { type: "share_location", reason: "Rescue teams need an accurate location.", sensitive: true },
  ],
};

export const ADAPTERS: Record<Domain, DomainAdapter> = { medical, disaster };

export function detectDomain(text: string): Domain {
  // Disaster keywords are checked first because they are more specific.
  return ADAPTERS.disaster.detect.test(text) ? "disaster" : "medical";
}
