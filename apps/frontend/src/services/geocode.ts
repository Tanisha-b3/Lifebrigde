import { apiUrl } from "./api";

/**
 * Turns GPS coordinates into a readable place name ("Locality, City").
 * Goes through our own backend (or VITE_API_BASE_URL when frontend and backend are deployed separately).
 * Returns null when the lookup fails so callers can fall back to coordinates.
 */
export async function reverseGeocodeName(lat: number, lon: number): Promise<string | null> {
  try {
    const res = await fetch(apiUrl(`/api/v1/context/place?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}`), {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const { name } = (await res.json()) as { name: string | null };
    return name && name !== "Your location" ? name : null;
  } catch {
    return null;
  }
}

/** Place name when available, otherwise the coordinates with accuracy. */
export async function describePosition(pos: GeolocationPosition): Promise<string> {
  const { latitude, longitude, accuracy } = pos.coords;
  const name = await reverseGeocodeName(latitude, longitude);
  return name ?? `${latitude.toFixed(4)}, ${longitude.toFixed(4)} (±${Math.round(accuracy)} m)`;
}
