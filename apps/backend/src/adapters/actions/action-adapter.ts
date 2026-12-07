import type { ActionType } from "@lifebridge/shared";

export interface AdapterExecutionContext {
  incidentId: string;
  actionId: string;
  actorId: string;
  idempotencyKey: string;
  summary?: string;
  location?: string;
}

export interface AdapterExecutionResult {
  status: "COMPLETED" | "UNAVAILABLE";
  message: string;
  output?: Record<string, unknown>;
}

export interface ActionAdapter {
  readonly type: ActionType;
  validate(ctx: AdapterExecutionContext): void;
  execute(ctx: AdapterExecutionContext): Promise<AdapterExecutionResult>;
}

const emergencyCallAdapter: ActionAdapter = {
  type: "emergency_call",
  validate() {},
  async execute(ctx) {
    return {
      status: "COMPLETED",
      message: "Emergency call script prepared for 112/108. LifeBridge has NOT placed any phone call automatically.",
      output: {
        helpline: "112",
        location: ctx.location ?? "Location not confirmed",
        dispatched: false,
      },
    };
  },
};

const handoverAdapter: ActionAdapter = {
  type: "generate_handover",
  validate() {},
  async execute(ctx) {
    return {
      status: "COMPLETED",
      message: "Non-diagnostic handover brief prepared for receiving medical personnel.",
      output: {
        incidentId: ctx.incidentId,
        summary: ctx.summary ?? "",
        dispatched: false,
      },
    };
  },
};

const facilityAdapter: ActionAdapter = {
  type: "find_facility",
  validate() {},
  async execute(ctx) {
    return {
      status: "COMPLETED",
      message:
        "Facility lookup brief prepared. Live hospital bed API is not connected — call 108/112 to confirm nearest emergency department.",
      output: { location: ctx.location ?? "Unknown", liveFeedConnected: false },
    };
  },
};

const shareLocationAdapter: ActionAdapter = {
  type: "share_location",
  validate() {},
  async execute(ctx) {
    return {
      status: "COMPLETED",
      message: ctx.location
        ? `Location summary (${ctx.location}) prepared for manual sharing with trusted contacts or responders.`
        : "Location-share brief prepared. Confirm your location before sharing externally.",
      output: { location: ctx.location ?? null, sharedExternally: false },
    };
  },
};

const rescueRequestAdapter: ActionAdapter = {
  type: "rescue_request",
  validate() {},
  async execute(ctx) {
    return {
      status: "COMPLETED",
      message: "Disaster rescue request brief prepared for 112 / SDRF 1070. No external dispatch was triggered.",
      output: { helpline: "1070", location: ctx.location ?? "Unknown", dispatched: false },
    };
  },
};

/** Allowlisted registry: Gemini cannot invoke arbitrary URLs, shell commands, or unregistered adapters. */
export const ACTION_ADAPTERS = new Map<ActionType, ActionAdapter>([
  ["emergency_call", emergencyCallAdapter],
  ["generate_handover", handoverAdapter],
  ["find_facility", facilityAdapter],
  ["share_location", shareLocationAdapter],
  ["rescue_request", rescueRequestAdapter],
]);
