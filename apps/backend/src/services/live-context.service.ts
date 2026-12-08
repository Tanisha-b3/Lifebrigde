export type FeedType = "weather" | "traffic" | "alert" | "safety" | "news";

export interface LiveFeedItem {
  id: string;
  type: FeedType;
  title: string;
  detail: string;
  source: string;
  /** ISO time the source says the data was observed/issued; null if the source gives none. */
  observedAt: string | null;
  status: "live" | "unavailable";
  severity?: "info" | "warning" | "critical";
  url?: string;
}

export interface LiveContext {
  place: { name: string; lat: number; lon: number; locality?: string; city?: string };
  fetchedAt: string;
  items: LiveFeedItem[];
}

export class LocationNotFoundError extends Error {}

type FetchFn = typeof fetch;

const TIMEOUT_MS = 6000;
const CACHE_TTL_MS = 5 * 60_000;
// GDACS responds in ~30 s, so it is refreshed in the background and never blocks a request.
const GDACS_TTL_MS = 15 * 60_000;
const GDACS_TIMEOUT_MS = 60_000;
const GDACS_URL = "https://www.gdacs.org/gdacsapi/api/events/geteventlist/EVENTS4APP";

type GdacsFeature = { geometry?: { coordinates?: [number, number] }; properties: Record<string, unknown> };
const DEFAULT_PLACE = "New Delhi";

const WMO: Record<number, string> = {
  0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast", 45: "Fog", 48: "Freezing fog",
  51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle", 61: "Light rain", 63: "Moderate rain", 65: "Heavy rain",
  66: "Freezing rain", 67: "Heavy freezing rain", 71: "Light snow", 73: "Snow", 75: "Heavy snow",
  80: "Rain showers", 81: "Moderate rain showers", 82: "Violent rain showers", 95: "Thunderstorm",
  96: "Thunderstorm with hail", 99: "Severe thunderstorm with hail",
};
const SEVERE_CODES = new Set([65, 67, 82, 95, 96, 99]);
const WARNING_CODES = new Set([45, 48, 61, 63, 66, 75, 80, 81]);

export function haversineKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

function decodeEntities(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/<[^>]*>/g, "")
    .trim();
}

/** Only absolute https links are ever returned to the client. */
function safeHttpsUrl(raw: string): string | undefined {
  try {
    const u = new URL(decodeEntities(raw));
    return u.protocol === "https:" ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

export function parseNewsRss(xml: string, limit = 5, note = "Unverified media report; confirm with official sources."): LiveFeedItem[] {
  const items: LiveFeedItem[] = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const block = m[1] ?? "";
    const tag = (name: string) => decodeEntities(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`).exec(block)?.[1] ?? "");
    const title = tag("title");
    if (!title) continue;
    const pub = Date.parse(tag("pubDate"));
    const source = tag("source") || "News";
    items.push({
      id: `news-${items.length}`,
      type: "news",
      title: title.slice(0, 200),
      detail: `${source}. ${note}`,
      source: `Google News (${source})`,
      observedAt: Number.isNaN(pub) ? null : new Date(pub).toISOString(),
      status: "live",
      severity: "info",
      url: safeHttpsUrl(/<link>([\s\S]*?)<\/link>/.exec(block)?.[1] ?? ""),
    });
    if (items.length >= limit) break;
  }
  return items;
}

const CITY_ALIASES: Record<string, string[]> = {
  bengaluru: ["bangalore"], bangalore: ["bengaluru"], mumbai: ["bombay"], chennai: ["madras"],
  kolkata: ["calcutta"], gurugram: ["gurgaon"], pune: ["poona"], kochi: ["cochin"],
};

/** Neighbourhood names repeat across cities, so keep a local hit only if it names this city too. */
export function mentionsPlace(text: string, locality: string, city: string): boolean {
  const t = text.toLowerCase();
  const cities = [city.toLowerCase(), ...(CITY_ALIASES[city.toLowerCase()] ?? [])];
  return t.includes(locality.toLowerCase()) && cities.some((c) => t.includes(c));
}

export class LiveContextService {
  private cache = new Map<string, { at: number; value: Promise<LiveContext> }>();
  private gdacsCache: { at: number; features: GdacsFeature[] } | null = null;
  private gdacsInflight: Promise<void> | null = null;

  constructor(
    private fetchFn: FetchFn = fetch,
    private now: () => number = Date.now,
  ) {}

  private async getJson(url: string): Promise<unknown> {
    const res = await this.fetchFn(url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { accept: "application/json" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  /** Neighbourhood and city for coordinates via OpenStreetMap Nominatim (no key; cached by the caller). */
  private async reverseGeocode(lat: number, lon: number): Promise<{ locality?: string; city?: string } | null> {
    try {
      const res = await this.fetchFn(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=16&addressdetails=1&accept-language=en&lat=${lat}&lon=${lon}`,
        { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { "user-agent": "LifeBridge-AI/0.1 (hackathon prototype)", accept: "application/json" } },
      );
      if (!res.ok) return null;
      const a = ((await res.json()) as { address?: Record<string, string> }).address ?? {};
      const raw = a.neighbourhood ?? a.suburb ?? a.village ?? a.hamlet ?? a.town ?? a.city_district;
      // "Indiranagar 1st Stage" -> "Indiranagar" so news searches match how media write it.
      const locality = raw?.replace(/\s+\d+(st|nd|rd|th)?\s+(stage|phase|block|sector|cross|main).*$/i, "").trim();
      const city = a.city ?? a.town ?? a.state_district ?? a.county;
      return locality || city ? { locality: locality || undefined, city } : null;
    } catch {
      return null;
    }
  }

  /** Starts the slow hazard-alert download without waiting for it. */
  warmUp(): void {
    this.refreshGdacs();
  }

  private refreshGdacs(): Promise<void> {
    if (this.gdacsInflight) return this.gdacsInflight;
    this.gdacsInflight = (async () => {
      try {
        const res = await this.fetchFn(GDACS_URL, { signal: AbortSignal.timeout(GDACS_TIMEOUT_MS) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const d = (await res.json()) as { features?: GdacsFeature[] };
        this.gdacsCache = { at: this.now(), features: d.features ?? [] };
      } catch {
        /* keep any previous copy; the next request retries */
      } finally {
        this.gdacsInflight = null;
      }
    })();
    return this.gdacsInflight;
  }

  async resolvePlace(input: { place?: string; lat?: number; lon?: number }) {
    if (input.lat !== undefined && input.lon !== undefined) {
      // ~100 m precision is plenty for weather and local news; avoids sending an exact position.
      const lat = Math.round(input.lat * 1000) / 1000;
      const lon = Math.round(input.lon * 1000) / 1000;
      const named = await this.reverseGeocode(lat, lon);
      const city = named?.city ?? input.place?.split(",").pop()?.trim();
      const name = named ? [named.locality, named.city].filter((v, i, a) => v && a.indexOf(v) === i).join(", ") : city || "Your location";
      return { name: name || "Your location", lat, lon, locality: named?.locality, city };
    }
    const text = (input.place ?? "").trim() || DEFAULT_PLACE;
    // Try the most general part first (city), so street-level details are never sent to third parties.
    const parts = text.split(",").map((p) => p.trim()).filter(Boolean);
    const candidates = [...new Set([...parts.slice().reverse(), ...parts])];
    for (const name of candidates) {
      try {
        const data = (await this.getJson(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&language=en`,
        )) as { results?: { name: string; latitude: number; longitude: number }[] };
        const hit = data.results?.[0];
        if (hit) return { name: hit.name, lat: hit.latitude, lon: hit.longitude };
      } catch {
        /* try next candidate */
      }
    }
    return null;
  }

  get(input: { place?: string; lat?: number; lon?: number }): Promise<LiveContext> {
    const key = input.lat !== undefined && input.lon !== undefined
      ? `${input.lat.toFixed(3)},${input.lon.toFixed(3)}`
      : `place:${(input.place ?? DEFAULT_PLACE).toLowerCase().trim()}`;
    const hit = this.cache.get(key);
    if (hit && this.now() - hit.at < CACHE_TTL_MS) return hit.value; // also dedupes in-flight requests
    const value = this.build(input).catch((e) => {
      this.cache.delete(key);
      throw e;
    });
    this.cache.set(key, { at: this.now(), value });
    return value;
  }

  private async build(input: { place?: string; lat?: number; lon?: number }): Promise<LiveContext> {
    const place = await this.resolvePlace(input);
    if (!place) throw new LocationNotFoundError("Could not resolve location");

    const [weather, gdacs, quakes, news] = await Promise.allSettled([
      this.weather(place),
      this.gdacs(place),
      this.usgs(place),
      this.news(place),
    ]);
    const down = (id: string, type: FeedType, title: string, source: string, why: string): LiveFeedItem => ({
      id, type, title, detail: why, source, observedAt: null, status: "unavailable", severity: "info",
    });

    const items: LiveFeedItem[] = [
      weather.status === "fulfilled" ? weather.value : down("weather", "weather", "Weather", "Open-Meteo", "Weather data could not be fetched right now."),
      {
        id: "traffic",
        type: "traffic",
        title: "Traffic",
        detail: "Live traffic needs a provider key (TomTom, HERE or Google Maps) and is not connected.",
        source: "Not connected",
        observedAt: null,
        status: "unavailable",
        severity: "info",
      },
      ...(gdacs.status === "fulfilled" ? gdacs.value : [down("gdacs", "alert", "Hazard alerts", "GDACS", "Disaster alert feed could not be fetched right now.")]),
      ...(quakes.status === "fulfilled" ? quakes.value : []),
      ...(news.status === "fulfilled" ? news.value : [down("news", "news", "News", "Google News", "News could not be fetched right now.")]),
    ];
    return { place, fetchedAt: new Date(this.now()).toISOString(), items };
  }

  private async weather(p: { lat: number; lon: number }): Promise<LiveFeedItem> {
    const d = (await this.getJson(
      `https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}` +
        `&current=temperature_2m,precipitation,weather_code,wind_gusts_10m,visibility&timezone=auto`,
    )) as {
      utc_offset_seconds?: number;
      current: { time: string; temperature_2m: number; precipitation: number; weather_code: number; wind_gusts_10m: number; visibility?: number };
    };
    const c = d.current;
    const desc = WMO[c.weather_code] ?? "Unclassified conditions";
    const parts = [`${Math.round(c.temperature_2m)}°C`, desc];
    if (c.precipitation > 0) parts.push(`${c.precipitation} mm/h rain`);
    parts.push(`gusts ${Math.round(c.wind_gusts_10m)} km/h`);
    if (typeof c.visibility === "number") parts.push(`visibility ${(c.visibility / 1000).toFixed(1)} km`);
    const severe = SEVERE_CODES.has(c.weather_code) || c.precipitation >= 7.6 || c.wind_gusts_10m >= 75;
    const warn = WARNING_CODES.has(c.weather_code) || c.wind_gusts_10m >= 50 || (c.visibility ?? 99999) < 1000;
    const observed = Date.parse(`${c.time}:00Z`) - (d.utc_offset_seconds ?? 0) * 1000;
    return {
      id: "weather",
      type: "weather",
      title: "Current weather",
      detail: parts.join(" · "),
      source: "Open-Meteo (model data)",
      observedAt: Number.isNaN(observed) ? null : new Date(observed).toISOString(),
      status: "live",
      severity: severe ? "critical" : warn ? "warning" : "info",
    };
  }

  private async gdacs(p: { lat: number; lon: number }): Promise<LiveFeedItem[]> {
    if (!this.gdacsCache || this.now() - this.gdacsCache.at > GDACS_TTL_MS) {
      const refresh = this.refreshGdacs();
      // Wait only if there is nothing to show yet and a fast response is plausible; otherwise show a note.
      if (!this.gdacsCache) {
        await Promise.race([refresh, new Promise((r) => setTimeout(r, 2500))]);
      }
    }
    if (!this.gdacsCache) {
      return [{ id: "gdacs-loading", type: "alert", title: "Hazard alerts are loading", detail: "The disaster alert feed is slow to respond. Refresh in a minute.", source: "GDACS", observedAt: null, status: "unavailable", severity: "info" }];
    }
    const d = { features: this.gdacsCache.features };
    const out: LiveFeedItem[] = [];
    for (const f of d.features ?? []) {
      const [lon, lat] = f.geometry?.coordinates ?? [];
      if (typeof lat !== "number" || typeof lon !== "number") continue;
      const km = haversineKm(p, { lat, lon });
      if (km > 1500) continue;
      const pr = f.properties;
      const level = String(pr.alertlevel ?? "Green");
      const when = Date.parse(String(pr.datemodified ?? pr.fromdate ?? ""));
      out.push({
        id: `gdacs-${String(pr.eventtype)}-${String(pr.eventid)}`,
        type: "alert",
        title: String(pr.name ?? "Disaster alert").slice(0, 160),
        detail: `${level} alert level · about ${Math.round(km)} km away`,
        source: "GDACS (UN / EU disaster alert system)",
        observedAt: Number.isNaN(when) ? null : new Date(when).toISOString(),
        status: "live",
        severity: level === "Red" ? "critical" : level === "Orange" ? "warning" : "info",
        url: safeHttpsUrl(String((pr.url as { report?: string } | undefined)?.report ?? "")),
      });
    }
    return out.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "critical" ? -1 : b.severity === "critical" ? 1 : a.severity === "warning" ? -1 : 1)).slice(0, 3);
  }

  private async usgs(p: { lat: number; lon: number }): Promise<LiveFeedItem[]> {
    const d = (await this.getJson("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson")) as {
      features?: { geometry: { coordinates: [number, number, number] }; properties: { mag: number; place: string; time: number; url: string } }[];
    };
    return (d.features ?? [])
      .map((f) => ({ f, km: haversineKm(p, { lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0] }) }))
      .filter((x) => x.km <= 1000)
      .sort((a, b) => a.km - b.km)
      .slice(0, 2)
      .map(({ f, km }, i) => ({
        id: `usgs-${i}`,
        type: "alert" as const,
        title: `M${f.properties.mag.toFixed(1)} earthquake: ${f.properties.place}`.slice(0, 160),
        detail: `About ${Math.round(km)} km away. Reported by USGS in the last 24 hours.`,
        source: "USGS",
        observedAt: new Date(f.properties.time).toISOString(),
        status: "live" as const,
        severity: f.properties.mag >= 6 ? ("critical" as const) : ("warning" as const),
        url: safeHttpsUrl(f.properties.url),
      }));
  }

  private async newsQuery(q: string, note?: string): Promise<LiveFeedItem[]> {
    const res = await this.fetchFn(
      `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-IN&gl=IN&ceid=IN:en`,
      { signal: AbortSignal.timeout(TIMEOUT_MS) },
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return parseNewsRss(await res.text(), 6, note);
  }

  /** Neighbourhood-level news first (hazards, then general), city-wide hazards as a fallback. */
  private async news(p: { name: string; locality?: string; city?: string }): Promise<LiveFeedItem[]> {
    const city = p.city ?? p.name;
    const local = p.locality && p.locality.toLowerCase() !== city.toLowerCase() ? p.locality : undefined;
    const HAZARD = "(flood OR cyclone OR earthquake OR \"heavy rain\" OR landslide OR fire OR accident)";
    const sameCity = (items: LiveFeedItem[]) => items.filter((i) => local && mentionsPlace(i.title, local, city));
    const tasks: Promise<LiveFeedItem[]>[] = [];
    if (local) {
      tasks.push(this.newsQuery(`${HAZARD} "${local}" ${city} when:3d`, `Near ${local}. Unverified media report; confirm with official sources.`).then(sameCity));
      tasks.push(this.newsQuery(`"${local}" ${city} when:2d`, `Local report mentioning ${local}. Unverified; confirm with official sources.`).then(sameCity));
    }
    tasks.push(this.newsQuery(`${HAZARD} ${city} when:2d`, `City-wide report for ${city}. Unverified media report; confirm with official sources.`));
    // Latest general headlines for the city (last 24h) so the feed is never dominated by older hazard stories.
    tasks.push(this.newsQuery(`${city} when:1d`, `Latest report for ${city}. Unverified media report; confirm with official sources.`));
    const settled = await Promise.allSettled(tasks);
    if (settled.every((r) => r.status === "rejected")) throw new Error("news unavailable");
    const seen = new Set<string>();
    const merged = settled
      .flatMap((r) => (r.status === "fulfilled" ? r.value : []))
      .filter((i) => {
        const k = i.title.toLowerCase();
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      // Newest first; undated items last.
      .sort((a, b) => (b.observedAt ? Date.parse(b.observedAt) : 0) - (a.observedAt ? Date.parse(a.observedAt) : 0))
      .slice(0, 8)
      .map((i, idx) => ({ ...i, id: `news-${idx}` }));
    if (merged.length === 0) {
      return [{ id: "news-none", type: "news", title: "No recent news found", detail: `No matching reports for ${local ? local + ", " : ""}${city} in the last few days.`, source: "Google News", observedAt: null, status: "live", severity: "info" }];
    }
    return merged;
  }
}
