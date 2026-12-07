import { describe, expect, it } from "vitest";
import { LiveContextService, haversineKm, mentionsPlace, parseNewsRss } from "../../apps/backend/src/services/live-context.service";

const geo = { results: [{ name: "Chennai", latitude: 13.09, longitude: 80.28 }] };
const weather = (code: number, precip = 0, gust = 10) => ({
  utc_offset_seconds: 19800,
  current: { time: "2026-12-04T17:30", temperature_2m: 27.4, precipitation: precip, weather_code: code, wind_gusts_10m: gust, visibility: 14000 },
});
const rss = `<rss><channel>
<item><title>Heavy rain lashes Chennai - The Hindu</title><link>https://example.com/a</link><pubDate>Fri, 04 Dec 2026 07:00:00 GMT</pubDate><source url="x">The Hindu</source></item>
<item><title><![CDATA[Bad &amp; <b>link</b>]]></title><link>javascript:alert(1)</link><pubDate>Fri, 04 Dec 2026 06:00:00 GMT</pubDate></item>
</channel></rss>`;

const gdacs = {
  features: [
    { geometry: { coordinates: [80.3, 13.2] }, properties: { eventtype: "FL", eventid: 1, name: "Flood in India", alertlevel: "Orange", datemodified: "2026-12-04T10:00:00", url: { report: "https://www.gdacs.org/report" } } },
    { geometry: { coordinates: [-70, -40] }, properties: { eventtype: "EQ", eventid: 2, name: "Far away quake", alertlevel: "Red" } },
  ],
};
const quakes = { features: [{ geometry: { coordinates: [80.5, 13.5, 10] }, properties: { mag: 5.2, place: "Bay of Bengal", time: 1796385669000, url: "https://earthquake.usgs.gov/e/1" } }] };

function fakeFetch(opts: { code?: number; precip?: number; failNews?: boolean; failWeather?: boolean } = {}) {
  const calls: string[] = [];
  const fn = (async (url: string) => {
    calls.push(url);
    const json = (b: unknown) => new Response(JSON.stringify(b));
    if (url.includes("geocoding-api")) return json(geo);
    if (url.includes("nominatim")) return json({ address: { neighbourhood: "Indiranagar 1st Stage", city: "Bengaluru" } });
    if (url.includes("open-meteo.com/v1/forecast")) {
      if (opts.failWeather) throw new Error("network down");
      return json(weather(opts.code ?? 3, opts.precip ?? 0));
    }
    if (url.includes("gdacs.org")) return json(gdacs);
    if (url.includes("usgs.gov")) return json(quakes);
    if (url.includes("news.google.com")) return opts.failNews ? new Response("x", { status: 500 }) : new Response(rss);
    throw new Error("unexpected url " + url);
  }) as unknown as typeof fetch;
  return { fn, calls };
}

describe("live context", () => {
  it("computes great-circle distance", () => {
    expect(Math.round(haversineKm({ lat: 28.61, lon: 77.21 }, { lat: 19.07, lon: 72.88 }))).toBeGreaterThan(1100);
  });

  it("parses news, decodes entities and drops non-https links", () => {
    const items = parseNewsRss(rss);
    expect(items[0]).toMatchObject({ type: "news", url: "https://example.com/a" });
    expect(items[0]?.detail).toMatch(/Unverified/);
    expect(items[1]?.title).toBe("Bad & link");
    expect(items[1]?.url).toBeUndefined();
  });

  it("returns weather, nearby hazards, earthquakes and news; filters far events", async () => {
    const svc = new LiveContextService(fakeFetch().fn);
    await svc.warmUp();
    const ctx = await svc.get({ place: "Velachery, Chennai" });
    expect(ctx.place.name).toBe("Chennai");
    const ids = ctx.items.map((i) => i.id);
    expect(ids).toContain("weather");
    expect(ids).toContain("gdacs-FL-1");
    expect(ids).not.toContain("gdacs-EQ-2");
    expect(ctx.items.some((i) => i.id.startsWith("usgs"))).toBe(true);
    expect(ctx.items.some((i) => i.type === "news")).toBe(true);
  });

  it("marks traffic as not connected instead of inventing data", async () => {
    const ctx = await new LiveContextService(fakeFetch().fn).get({ place: "Chennai" });
    expect(ctx.items.find((i) => i.type === "traffic")).toMatchObject({ status: "unavailable" });
  });

  it("flags severe weather", async () => {
    const ctx = await new LiveContextService(fakeFetch({ code: 65, precip: 9 }).fn).get({ place: "Chennai" });
    expect(ctx.items.find((i) => i.id === "weather")?.severity).toBe("critical");
  });

  it("survives a failing source and says which one is unavailable", async () => {
    const ctx = await new LiveContextService(fakeFetch({ failWeather: true, failNews: true }).fn).get({ place: "Chennai" });
    expect(ctx.items.find((i) => i.id === "weather")).toMatchObject({ status: "unavailable" });
    expect(ctx.items.find((i) => i.id === "news")).toMatchObject({ status: "unavailable" });
  });

  it("only sends the city, not street-level detail, to geocoding and news", async () => {
    const f = fakeFetch();
    await new LiveContextService(f.fn).get({ place: "Flat 4B, 12 Gandhi Street, Velachery, Chennai" });
    const geoUrl = f.calls.find((u) => u.includes("geocoding-api"))!;
    expect(decodeURIComponent(geoUrl)).toContain("name=Chennai");
    expect(f.calls.join(" ")).not.toContain("Gandhi");
  });

  it("caches and de-duplicates identical requests", async () => {
    const f = fakeFetch();
    const svc = new LiveContextService(f.fn);
    await Promise.all([svc.get({ place: "Chennai" }), svc.get({ place: "Chennai" })]);
    await svc.get({ place: "Chennai" });
    expect(f.calls.filter((u) => u.includes("open-meteo.com/v1/forecast"))).toHaveLength(1);
  });

  it("rejects an unresolvable place", async () => {
    const fn = (async () => new Response(JSON.stringify({ results: [] }))) as unknown as typeof fetch;
    await expect(new LiveContextService(fn).get({ place: "zzzz" })).rejects.toThrow(/resolve/);
  });

  it("names the neighbourhood for coordinates and searches local news by it", async () => {
    const f = fakeFetch();
    const ctx = await new LiveContextService(f.fn).get({ lat: 12.97841234, lon: 77.64081234 });
    expect(ctx.place).toMatchObject({ name: "Indiranagar, Bengaluru", locality: "Indiranagar", city: "Bengaluru" });
    const newsUrls = f.calls.filter((u) => u.includes("news.google.com")).map(decodeURIComponent);
    expect(newsUrls.some((u) => u.includes(`"Indiranagar" Bengaluru`))).toBe(true);
    expect(newsUrls.some((u) => u.includes("Bengaluru") && !u.includes("Indiranagar"))).toBe(true);
  });

  it("rounds coordinates before sending them to third parties", async () => {
    const f = fakeFetch();
    await new LiveContextService(f.fn).get({ lat: 12.97841234, lon: 77.64081234 });
    const external = f.calls.join(" ");
    expect(external).not.toContain("12.97841234");
    expect(external).toContain("12.978");
  });

  it("falls back to the city if reverse geocoding fails", async () => {
    const f = fakeFetch();
    const failing = (async (u: string, init?: RequestInit) => {
      if (String(u).includes("nominatim")) throw new Error("blocked");
      return f.fn(u, init);
    }) as unknown as typeof fetch;
    const ctx = await new LiveContextService(failing).get({ lat: 13.09, lon: 80.28, place: "Velachery, Chennai" });
    expect(ctx.place.name).toBe("Chennai");
    expect(ctx.items.some((i) => i.id === "weather" && i.status === "live")).toBe(true);
  });

  it("drops neighbourhood news that does not name the same city (Delhi vs Bengaluru Defence Colony)", () => {
    expect(mentionsPlace("Delhi launches Defence Colony drain project", "Defence Colony", "Bengaluru")).toBe(false);
    expect(mentionsPlace("Water logging in Indiranagar, Bangalore", "Indiranagar", "Bengaluru")).toBe(true);
    expect(mentionsPlace("Indiranagar metro update", "Indiranagar", "Bengaluru")).toBe(false);
  });
});
