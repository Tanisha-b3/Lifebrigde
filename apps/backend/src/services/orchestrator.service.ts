import { randomUUID } from "node:crypto";
import {
  assessRisk,
  buildFacts,
  detectInjection,
  findContradictions,
  immediateGuidance,
  maxPriority,
  validateFile,
  type Action,
  type AnalyzeRequest,
  type Extraction,
  type Priority,
} from "@lifebridge/shared";
import { validateAiExtraction } from "../ai/safety/ai-firewall";
import type { StorageAdapter } from "../adapters/storage/storage.adapter";
import { ADAPTERS, detectDomain } from "../domains/adapters";
import type { IncidentEventService } from "../events/incident-events.service";
import {
  InMemoryIncidentRepository,
  mapActionToLifecycle,
  type ManagedAction,
  type StoredEvidence,
} from "../repositories/incident.repository";
import type { ActionRepository } from "../repositories/memory.repository";
import { buildActions } from "./action.service";
import { fetchLocationContext, fetchOfficialData } from "./context.service";
import { extractIncident, type ModelClient } from "./gemini.service";

export class InvalidFileError extends Error {}

export interface AnalysisResult {
  incident_id: string;
  domain: string;
  priority: Priority;
  immediate_guidance: string[];
  extraction: Extraction | null;
  facts: ReturnType<typeof buildFacts>;
  contradictions: ReturnType<typeof findContradictions>;
  missing_information: string[];
  actions: Action[];
  warnings: string[];
  diagnosis: null;
  ai_status: "ok" | "fallback";
  timings_ms: { total: number };
}

export interface Logger {
  info(msg: string, meta?: Record<string, unknown>): void;
}

export class Orchestrator {
  constructor(
    private model: ModelClient | null,
    private repo: ActionRepository,
    private logger: Logger = { info: () => undefined },
    private events?: IncidentEventService,
    private storage?: StorageAdapter,
  ) {}

  cancel(incidentId: string): boolean {
    return this.events?.cancel(incidentId) ?? false;
  }

  async analyze(
    req: AnalyzeRequest,
    ownerId: string,
    opts?: { incidentId?: string },
  ): Promise<AnalysisResult> {
    const started = Date.now();
    const warnings: string[] = [];
    const incidentId = opts?.incidentId ?? `LB-${randomUUID().slice(0, 8).toUpperCase()}`;
    const controller = this.events?.registerCancellation(incidentId);

    try {
      this.events?.publish(incidentId, {
        event: "analysis.stage",
        stage: "intent",
        status: "running",
      });

      for (const a of req.attachments) {
        const check = validateFile(a.mimeType, a.dataBase64);
        if (!check.ok) throw new InvalidFileError(`${a.name}: ${check.reason}`);
      }

      if (detectInjection(req.text).length > 0) {
        warnings.push("Input contained instruction-like text. It was treated as data only.");
      }

      const domain = req.domain ?? detectDomain(req.text);
      const adapter = ADAPTERS[domain];

      this.events?.publish(incidentId, {
        event: "analysis.stage",
        stage: "intent",
        status: "completed",
        durationMs: Date.now() - started,
      });

      // Deterministic triage runs first and is never downgraded by the model.
      this.events?.publish(incidentId, {
        event: "analysis.stage",
        stage: "risk",
        status: "running",
      });
      const baseline = assessRisk({ text: req.text });
      this.events?.publish(incidentId, {
        event: "analysis.stage",
        stage: "risk",
        status: "completed",
      });

      this.events?.publish(incidentId, {
        event: "analysis.stage",
        stage: "extraction",
        status: "running",
      });

      const [extractionR, locationR, officialR] = await Promise.allSettled([
        this.model
          ? extractIncident(this.model, {
              text: req.text,
              domain,
              domainHint: adapter.extractionHint,
              attachments: req.attachments,
              location: req.location,
            })
          : Promise.reject(new Error("AI not configured")),
        fetchLocationContext(req.location),
        fetchOfficialData(),
      ]);

      if (controller?.signal.aborted) {
        throw new Error("Analysis cancelled");
      }

      let extraction: Extraction | null = null;
      let aiStatus: "ok" | "fallback" = "ok";
      if (extractionR.status === "fulfilled") {
        const validated = validateAiExtraction(extractionR.value);
        extraction = validated.sanitized;
        if (!validated.valid) {
          warnings.push(`AI safety firewall sanitized output (${validated.violations.join(", ")}).`);
        }
      } else {
        aiStatus = "fallback";
        warnings.push("AI analysis unavailable. Showing rule-based guidance only; please review manually.");
      }

      this.events?.publish(incidentId, {
        event: "analysis.stage",
        stage: "extraction",
        status: "completed",
      });

      let priority = baseline.priority;
      if (extraction) {
        const fromModel = assessRisk({
          symptoms: extraction.symptoms,
          text: [extraction.summary, ...extraction.hazards, ...extraction.facts.map((f) => f.fact)].join(" . "),
        });
        priority = maxPriority(priority, fromModel.priority);
      }

      this.events?.publish(incidentId, {
        event: "analysis.stage",
        stage: "evidence",
        status: "running",
      });

      const contradictions = extraction ? findContradictions(extraction.facts) : [];
      if (contradictions.length) warnings.push("Conflicting information found across sources.");
      const facts = extraction ? buildFacts(extraction.facts, contradictions) : [];

      this.events?.publish(incidentId, {
        event: "analysis.stage",
        stage: "evidence",
        status: "completed",
      });

      this.events?.publish(incidentId, {
        event: "analysis.stage",
        stage: "contradictions",
        status: "running",
      });

      const missing = new Set(extraction?.missing_information ?? []);
      const location = locationR.status === "fulfilled" ? locationR.value : null;
      if (!req.location && !extraction?.location) missing.add("current_location");
      if (location?.needsConfirmation && req.location) warnings.push("Please confirm your location is correct.");
      if (extraction?.unreadable_inputs.length) {
        warnings.push(`Unreadable input: ${extraction.unreadable_inputs.join(", ")}`);
      }
      if (officialR.status === "fulfilled") warnings.push(...officialR.value.warnings);
      else warnings.push("Official reference data unavailable; cached emergency numbers still apply.");

      this.events?.publish(incidentId, {
        event: "analysis.stage",
        stage: "contradictions",
        status: "completed",
      });

      this.events?.publish(incidentId, {
        event: "analysis.stage",
        stage: "actions",
        status: "running",
      });

      const actions = buildActions(
        adapter.planActions({ priority, hasLocation: !!(req.location ?? extraction?.location) }),
      );
      this.repo.savePlan({ incidentId, ownerId, actions });

      const baseGuidance = immediateGuidance(priority, req.language, { domain, matchedRules: baseline.matchedRules });
      const aiSteps = extraction?.immediate_safety_steps ?? [];
      const guidance = Array.from(new Set([...baseGuidance, ...aiSteps])).slice(0, 5);
      const total = Date.now() - started;

      // Persist rich incident record if repository supports it
      if (this.repo instanceof InMemoryIncidentRepository) {
        const now = new Date().toISOString();
        const storedEvidence: StoredEvidence[] = [
          {
            id: `ev-${randomUUID().slice(0, 8)}`,
            incidentId,
            kind: "text",
            title: "Primary Incident Description",
            content: req.text,
            sourceLabel: "User text input",
            createdAt: now,
          },
        ];

        for (const att of req.attachments) {
          let storageKey: string | undefined;
          let sizeBytes: number | undefined;
          if (this.storage) {
            const meta = await this.storage.putObject({
              incidentId,
              fileName: att.name,
              mimeType: att.mimeType,
              data: Buffer.from(att.dataBase64, "base64"),
            });
            storageKey = meta.storageKey;
            sizeBytes = meta.sizeBytes;
          }
          storedEvidence.push({
            id: `ev-${randomUUID().slice(0, 8)}`,
            incidentId,
            kind: att.mimeType.startsWith("image/") ? "image" : "document",
            title: att.name,
            mimeType: att.mimeType,
            storageKey,
            sizeBytes,
            sourceLabel: "Uploaded file",
            createdAt: now,
          });
        }

        const managedActions: ManagedAction[] = actions.map((a) => ({
          ...a,
          incidentId,
          lifecycleStatus: mapActionToLifecycle(a),
          version: 1,
          auditTrail: [
            {
              id: randomUUID(),
              incidentId,
              actionId: a.id,
              event: "PROPOSED",
              actor: "ActionPlanner",
              detail: a.reason,
              createdAt: now,
            },
          ],
        }));

        const rawTitle = (extraction?.summary || req.text).split(/[.!?]/)[0]?.trim() || req.text.trim();
        const cleanTitle = rawTitle.length > 68 ? `${rawTitle.slice(0, 65).replace(/\s+\S*$/, "")}…` : rawTitle;

        this.repo.saveIncident({
          id: incidentId,
          ownerId,
          title: cleanTitle,
          domain,
          priority,
          status: "ready",
          reviewStatus: "pending",
          responses: [],
          location: req.location ?? extraction?.location ?? undefined,
          summary: extraction?.summary || req.text.slice(0, 300),
          immediateGuidance: guidance,
          missingInformation: [...missing],
          warnings,
          aiStatus,
          processingMs: total,
          createdAt: now,
          updatedAt: now,
          evidence: storedEvidence,
          facts: facts.map((f, idx) => ({
            ...f,
            id: `fact-${incidentId}-${idx + 1}`,
            incidentId,
            version: 1,
            userCorrected: false,
            updatedAt: now,
          })),
          contradictions: contradictions.map((c, idx) => ({
            id: `con-${incidentId}-${idx + 1}`,
            incidentId,
            key: c.key,
            claims: c.values,
            resolutionStatus: "unresolved",
            updatedAt: now,
          })),
          actions: managedActions,
        });

        this.repo.appendAudit({
          incidentId,
          event: "INCIDENT_ANALYZED",
          actor: ownerId,
          detail: `domain=${domain} priority=${priority} aiStatus=${aiStatus} ms=${total}`,
        });
      }

      this.events?.publish(incidentId, {
        event: "analysis.stage",
        stage: "actions",
        status: "completed",
      });
      this.events?.publish(incidentId, {
        event: "analysis.completed",
        stage: "completed",
        status: "completed",
        durationMs: total,
      });

      // Metadata only: report content is never logged.
      this.logger.info("incident analysed", { incidentId, domain, priority, aiStatus, total });

      return {
        incident_id: incidentId,
        domain,
        priority,
        immediate_guidance: guidance,
        extraction,
        facts,
        contradictions,
        missing_information: [...missing],
        actions,
        warnings,
        diagnosis: null,
        ai_status: aiStatus,
        timings_ms: { total },
      };
    } catch (err) {
      this.events?.publish(incidentId, {
        event: "analysis.failed",
        stage: "failed",
        status: "failed",
        message: err instanceof Error ? err.message : "Analysis failed",
      });
      throw err;
    } finally {
      this.events?.clearController(incidentId);
    }
  }
}
