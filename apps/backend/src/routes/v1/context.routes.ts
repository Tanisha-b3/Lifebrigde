import { Router } from "express";
import { z } from "zod";
import { EMERGENCY_CONTACTS_IN } from "@lifebridge/shared";
import { LocationNotFoundError } from "../../services/live-context.service";
import type { V1RouterDeps } from "./types";

const LiveContextQuerySchema = z.object({
  place: z.string().trim().max(120).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lon: z.coerce.number().min(-180).max(180).optional(),
});

export function buildContextRouter(deps: V1RouterDeps): Router {
  const r = Router();

  r.get("/context/live", async (req, res, next) => {
    try {
      const q = LiveContextQuerySchema.parse(req.query);
      res.setHeader("cache-control", "private, max-age=60");
      res.json(await deps.liveContext.get(q));
    } catch (e) {
      if (e instanceof LocationNotFoundError) return res.status(404).json({ error: "location_not_found" });
      next(e);
    }
  });

  r.get("/context/place", async (req, res, next) => {
    try {
      const lat = Number(req.query.lat);
      const lon = Number(req.query.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
        return res.status(400).json({ error: "invalid_coordinates" });
      }
      const place = await deps.liveContext.resolvePlace({ lat, lon });
      res.setHeader("cache-control", "private, max-age=3600");
      res.json({ name: place?.name ?? null });
    } catch (e) {
      next(e);
    }
  });

  r.get("/context/weather", (_req, res) =>
    res.json({
      status: "unavailable",
      source: "Live weather API not configured",
      updatedAt: new Date().toISOString(),
    }),
  );

  r.get("/context/traffic", (_req, res) =>
    res.json({
      status: "unavailable",
      source: "Live traffic API not configured",
      updatedAt: new Date().toISOString(),
    }),
  );

  r.get("/context/alerts", (_req, res) =>
    res.json({
      status: "cached",
      source: "Static emergency contacts baseline",
      contacts: EMERGENCY_CONTACTS_IN,
      updatedAt: new Date().toISOString(),
    }),
  );

  r.get("/context/feed", async (req, res, next) => {
    try {
      const q = LiveContextQuerySchema.parse(req.query);
      res.setHeader("cache-control", "private, max-age=60");
      const live = await deps.liveContext.get(q);
      res.json({
        place: live.place,
        fetchedAt: live.fetchedAt,
        items: [
          ...live.items.map((i) => ({ ...i, updatedAt: i.observedAt ?? live.fetchedAt })),
          {
            id: "ctx-numbers",
            type: "safety",
            title: "Official emergency numbers",
            detail: `National: ${EMERGENCY_CONTACTS_IN[0].number} · Ambulance: ${EMERGENCY_CONTACTS_IN[1].number}`,
            source: "Static reference (verify before relying on it)",
            observedAt: null,
            updatedAt: live.fetchedAt,
            status: "cached",
            severity: "info",
          },
        ],
      });
    } catch (e) {
      if (e instanceof LocationNotFoundError) return res.status(404).json({ error: "location_not_found" });
      next(e);
    }
  });

  return r;
}
