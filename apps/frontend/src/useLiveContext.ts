import { useQuery } from "@tanstack/react-query";
import { fetchLiveContextApi } from "./services/api";

/** Live weather, hazard alerts and news for a place. Refreshes every 5 minutes. */
export function useLiveContext(place: string | undefined, coords?: { lat: number; lon: number }) {
  return useQuery({
    queryKey: ["live-context", place ?? "", coords?.lat ?? null, coords?.lon ?? null],
    queryFn: () => fetchLiveContextApi(place, coords),
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
    // Back off briefly once before surfacing the fallback error state.
    retry: 1,
    retryDelay: 1200,
    refetchOnWindowFocus: false,
  });
}
