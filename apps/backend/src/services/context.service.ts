import { EMERGENCY_CONTACTS_IN, checkFreshness } from "@lifebridge/shared";

export interface OfficialData {
  contacts: typeof EMERGENCY_CONTACTS_IN;
  fetchedAt: string;
  source: string;
  warnings: string[];
}

export interface LocationContext {
  provided: string | null;
  needsConfirmation: boolean;
  note: string;
}

/**
 * Placeholder adapters. Real integrations (Maps, weather, facility lookup) plug in here
 * behind the same signatures; the orchestrator already tolerates their failure.
 */
export async function fetchLocationContext(location?: string): Promise<LocationContext> {
  if (!location) {
    return { provided: null, needsConfirmation: true, note: "Location not provided; ask the user to confirm it." };
  }
  return { provided: location, needsConfirmation: true, note: "Location is user-reported and unconfirmed." };
}

export async function fetchOfficialData(): Promise<OfficialData> {
  const fetchedAt = new Date().toISOString();
  const freshness = checkFreshness(fetchedAt, 60 * 24 * 30);
  return {
    contacts: EMERGENCY_CONTACTS_IN,
    fetchedAt,
    source: "static reference: Indian national helpline numbers (verify before relying on them)",
    warnings: freshness.warning ? [freshness.warning] : [],
  };
}
