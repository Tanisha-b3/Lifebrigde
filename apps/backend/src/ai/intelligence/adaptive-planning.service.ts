import { assessRisk, immediateGuidance, type Domain, type Priority } from "@lifebridge/shared";

export interface AdaptivePlanInput {
  domain: Domain;
  previousPriority: Priority;
  updatedText: string;
  location?: string;
  existingActions: { id: string; type: string; status: string }[];
}

export interface AdaptivePlanResult {
  newPriority: Priority;
  escalated: boolean;
  invalidateApprovals: boolean;
  reason: string;
  immediateGuidance: string[];
  recommendedActionTypes: string[];
}

/**
 * Re-evaluates risk and recommended actions when incident conditions or clarification answers change.
 * Enforces deterministic minimum safety priorities and invalidates stale approvals on escalation.
 */
export function replanAdaptiveActions(input: AdaptivePlanInput): AdaptivePlanResult {
  const rank: Record<Priority, number> = { routine: 1, high: 2, urgent: 3 };
  const assessment = assessRisk({ text: input.updatedText });
  const newPriority: Priority =
    rank[assessment.priority] >= rank[input.previousPriority]
      ? assessment.priority
      : input.previousPriority;

  const escalated = rank[newPriority] > rank[input.previousPriority];
  const hasApproved = input.existingActions.some(
    (a) => a.status === "approved" || a.status === "prepared",
  );
  const invalidateApprovals = escalated && hasApproved;

  const recommendedActionTypes = [
    ...(newPriority === "urgent" ? ["emergency_call"] : []),
    ...(input.domain === "disaster" ? ["rescue_request"] : ["generate_handover", "find_facility"]),
    "share_location",
  ];

  const reason = escalated
    ? `Situation escalated from ${input.previousPriority.toUpperCase()} to ${newPriority.toUpperCase()} based on updated details.${
        invalidateApprovals ? " Prior approvals invalidated for human re-review." : ""
      }`
    : `Action plan refreshed at ${newPriority.toUpperCase()} priority with updated incident details.`;

  return {
    newPriority,
    escalated,
    invalidateApprovals,
    reason,
    immediateGuidance: immediateGuidance(newPriority, "en", { matchedRules: assessment.matchedRules }),
    recommendedActionTypes,
  };
}
