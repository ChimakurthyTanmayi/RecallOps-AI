import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { createServer as createViteServer } from "vite";
import {
  addMemoryEvent,
  createIncident,
  detectIncidentPatterns,
  getIncidentById,
  getLatestReflection,
  listIncidents,
  listMemoryEvents,
  saveLatestReflection,
  setPatternStatus,
  updateIncident,
} from "./server/db.ts";
import { analyzeIncidentWithGemini } from "./server/gemini.ts";
import {
  getHindsightConfig,
  getHindsightStatus,
  listBankMemories,
  recallIncidentMemories,
  reflectOnIncidents,
  retainVerifiedIncident,
} from "./server/hindsight.ts";
import type { FeedbackOutcome, Incident, Severity } from "./src/types.ts";

const app = express();
app.use(express.json({ limit: "2mb" }));

const VALID_SEVERITIES = new Set<Severity>(["Critical", "High", "Medium", "Low"]);
const VALID_FEEDBACK = new Set<FeedbackOutcome>(["worked", "partial", "failed"]);

function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== "MY_GEMINI_API_KEY");
}

function buildRecallQuery(incident: {
  title: string;
  affectedService: string;
  description: string;
  errorLogs: string;
}): string {
  const logSnippet = incident.errorLogs.split("\n").slice(0, 6).join(" ").slice(0, 500);
  return `Service: ${incident.affectedService}. Incident: ${incident.title}. Description: ${incident.description}. Errors: ${logSnippet}`;
}

async function investigateIncident(incident: Incident): Promise<{
  incident: Incident;
  geminiError?: string;
}> {
  const cfg = getHindsightConfig();
  const recallQuery = buildRecallQuery(incident);

  // Step 4: Hindsight Recall searches for related historical incidents
  const recall = await recallIncidentMemories(recallQuery);

  addMemoryEvent({
    operation: "recall",
    status: recall.available ? "success" : "unavailable",
    bankId: recall.bankId,
    incidentId: incident.id,
    summary: recall.available
      ? `Recalled ${recall.results.length} memory match(es) for ${incident.id} (${incident.affectedService})`
      : `Recall skipped for ${incident.id}: ${recall.error || "Hindsight unavailable"}`,
    resultCount: recall.results.length,
    detail: recall.error,
  });

  // Optional Reflect synthesis when relevant memories exist
  let reflectionText: string | undefined;
  if (recall.available && recall.results.length > 0) {
    const reflectRes = await reflectOnIncidents(
      `Given past verified incidents, what recurring root cause or proven remediation applies to "${incident.title}" on service "${incident.affectedService}"?`,
      cfg.bankId
    );
    if (reflectRes.available && reflectRes.text) {
      reflectionText = reflectRes.text;
      addMemoryEvent({
        operation: "reflect",
        status: "success",
        bankId: cfg.bankId,
        incidentId: incident.id,
        summary: `Synthesized pattern context for ${incident.id} from ${reflectRes.basedOnCount} memory fact(s)`,
        resultCount: reflectRes.basedOnCount,
      });
    }
  }

  // Step 3 & 5 & 6: Gemini analyses error logs + Hindsight memory context
  try {
    const analysis = await analyzeIncidentWithGemini({
      incident,
      hindsightAvailable: recall.available,
      recalledMemories: recall.results,
      rawMemoryPromptContext: recall.rawPromptContext,
      hindsightReflection: reflectionText,
      hindsightError: recall.error,
    });

    const updated =
      updateIncident(incident.id, {
        status: "Investigating",
        recalledMemories: recall.results,
        analysis,
      }) ?? incident;

    return { incident: updated };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gemini analysis failed.";
    const updated =
      updateIncident(incident.id, {
        recalledMemories: recall.results,
      }) ?? incident;
    return { incident: updated, geminiError: msg };
  }
}

// Health check
app.get("/api/health", async (_req, res) => {
  const hindsight = await getHindsightStatus();
  res.json({
    ok: true,
    geminiConfigured: isGeminiConfigured(),
    hindsight,
  });
});

// Dashboard overview
app.get("/api/dashboard", async (_req, res) => {
  const incidents = listIncidents();
  const hindsight = await getHindsightStatus();
  const patterns = detectIncidentPatterns(incidents);
  const events = listMemoryEvents();

  const severityCounts: Record<Severity, number> = {
    Critical: 0,
    High: 0,
    Medium: 0,
    Low: 0,
  };
  for (const inc of incidents) {
    severityCounts[inc.severity] = (severityCounts[inc.severity] ?? 0) + 1;
  }

  // Group activity by calendar date (last 7 distinct dates or days)
  const dayBuckets = new Map<string, { label: string; incidents: number; resolved: number; memories: number }>();
  for (const inc of [...incidents].reverse()) {
    const d = new Date(inc.timestamp);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    const existing = dayBuckets.get(key) ?? { label, incidents: 0, resolved: 0, memories: 0 };
    existing.incidents += 1;
    if (inc.status === "Resolved") existing.resolved += 1;
    if (inc.retainedInHindsight) existing.memories += 1;
    dayBuckets.set(key, existing);
  }

  const recallHitsCount = events.filter(
    (e) => e.operation === "recall" && e.status === "success" && (e.resultCount ?? 0) > 0
  ).length;

  const retainedMemoriesCount =
    hindsight.connected && typeof hindsight.memoryCount === "number"
      ? hindsight.memoryCount
      : incidents.filter((i) => i.retainedInHindsight).length;

  res.json({
    metrics: {
      totalIncidents: incidents.length,
      openIncidents: incidents.filter((i) => i.status !== "Resolved").length,
      criticalIncidents: incidents.filter((i) => i.severity === "Critical").length,
      resolvedIncidents: incidents.filter((i) => i.status === "Resolved").length,
      retainedMemoriesCount,
      verifiedResolutionsCount: incidents.filter((i) => Boolean(i.verifiedResolution)).length,
      recallHitsCount,
    },
    severityDistribution: (["Critical", "High", "Medium", "Low"] as Severity[]).map((severity) => ({
      severity,
      count: severityCounts[severity],
    })),
    activityTimeline: Array.from(dayBuckets.values()),
    recentIncidents: incidents.slice(0, 6),
    patterns,
    hindsight,
    geminiConfigured: isGeminiConfigured(),
  });
});

// List / search incidents
app.get("/api/incidents", (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";
  const severity = typeof req.query.severity === "string" ? req.query.severity : "";
  const status = typeof req.query.status === "string" ? req.query.status : "";

  let incidents = listIncidents();
  if (q) {
    incidents = incidents.filter(
      (i) =>
        i.id.toLowerCase().includes(q) ||
        i.title.toLowerCase().includes(q) ||
        i.affectedService.toLowerCase().includes(q) ||
        i.description.toLowerCase().includes(q) ||
        (i.confirmedRootCause ?? "").toLowerCase().includes(q) ||
        (i.verifiedResolution ?? "").toLowerCase().includes(q)
    );
  }
  if (severity && severity !== "All") {
    incidents = incidents.filter((i) => i.severity === severity);
  }
  if (status && status !== "All") {
    incidents = incidents.filter((i) => i.status === status);
  }
  res.json({ incidents });
});

// Single incident
app.get("/api/incidents/:id", (req, res) => {
  const inc = getIncidentById(req.params.id);
  if (!inc) {
    res.status(404).json({ error: "Incident not found" });
    return;
  }
  res.json({ incident: inc });
});

// Submit & investigate new incident
app.post("/api/incidents", async (req, res) => {
  const { title, description, errorLogs, affectedService, severity, timestamp } = req.body ?? {};

  if (typeof title !== "string" || title.trim().length < 3) {
    res.status(400).json({ error: "Incident title is required (at least 3 characters)." });
    return;
  }
  if (typeof description !== "string" || description.trim().length < 5) {
    res.status(400).json({ error: "Incident description is required." });
    return;
  }
  if (typeof affectedService !== "string" || affectedService.trim().length < 2) {
    res.status(400).json({ error: "Affected service is required." });
    return;
  }
  const cleanSeverity: Severity = VALID_SEVERITIES.has(severity) ? severity : "High";
  const cleanTimestamp =
    typeof timestamp === "string" && !Number.isNaN(Date.parse(timestamp))
      ? new Date(timestamp).toISOString()
      : new Date().toISOString();

  const created = createIncident({
    title: title.trim(),
    description: description.trim(),
    errorLogs: typeof errorLogs === "string" ? errorLogs.trim() : "",
    affectedService: affectedService.trim(),
    severity: cleanSeverity,
    timestamp: cleanTimestamp,
    status: "Investigating",
    isDemo: false,
  });

  const { incident, geminiError } = await investigateIncident(created);
  res.status(201).json({ incident, geminiError });
});

// Re-run investigation
app.post("/api/incidents/:id/reanalyze", async (req, res) => {
  const existing = getIncidentById(req.params.id);
  if (!existing) {
    res.status(404).json({ error: "Incident not found" });
    return;
  }
  const { incident, geminiError } = await investigateIncident(existing);
  if (geminiError) {
    res.status(502).json({ incident, error: geminiError });
    return;
  }
  res.json({ incident });
});

// Engineer feedback & verified Hindsight memory retention
app.post("/api/incidents/:id/feedback", async (req, res) => {
  const existing = getIncidentById(req.params.id);
  if (!existing) {
    res.status(404).json({ error: "Incident not found" });
    return;
  }

  const { outcome, confirmedRootCause, verifiedResolution, feedbackNotes } = req.body ?? {};
  if (!VALID_FEEDBACK.has(outcome)) {
    res.status(400).json({ error: "Valid feedback outcome ('worked' | 'partial' | 'failed') is required." });
    return;
  }

  const cleanRootCause = typeof confirmedRootCause === "string" ? confirmedRootCause.trim() : "";
  const cleanResolution = typeof verifiedResolution === "string" ? verifiedResolution.trim() : "";
  const cleanNotes = typeof feedbackNotes === "string" ? feedbackNotes.trim() : "";

  // Enforce strict rule: Only store verified resolutions as successful solutions in memory.
  const canRetain = outcome === "worked" && cleanRootCause.length > 0 && cleanResolution.length > 0;

  if (outcome === "worked" && (!cleanRootCause || !cleanResolution)) {
    res.status(400).json({
      error: "Please enter both the confirmed root cause and verified resolution before saving a verified fix.",
    });
    return;
  }

  const patch: Partial<Incident> = {
    feedbackOutcome: outcome,
    feedbackNotes: cleanNotes || existing.feedbackNotes,
    ...(cleanRootCause ? { confirmedRootCause: cleanRootCause } : {}),
    ...(cleanResolution && outcome === "worked" ? { verifiedResolution: cleanResolution } : {}),
    ...(canRetain
      ? { status: "Resolved", resolvedAt: new Date().toISOString() }
      : { status: "Investigating" }),
  };

  let updated = updateIncident(existing.id, patch) ?? existing;
  let retainResult: {
    attempted: boolean;
    success: boolean;
    bankId?: string;
    documentId?: string;
    error?: string;
  } = { attempted: false, success: false };

  if (canRetain) {
    const resRetain = await retainVerifiedIncident(updated);
    retainResult = {
      attempted: true,
      success: resRetain.success,
      bankId: resRetain.bankId,
      documentId: resRetain.documentId,
      error: resRetain.error,
    };

    addMemoryEvent({
      operation: "retain",
      status: resRetain.success ? "success" : resRetain.error?.includes("configured") ? "unavailable" : "error",
      bankId: resRetain.bankId,
      incidentId: updated.id,
      summary: resRetain.success
        ? `Retained verified resolution for ${updated.id} (${updated.title})`
        : `Failed to retain ${updated.id} in Hindsight: ${resRetain.error}`,
      resultCount: resRetain.itemsCount,
      detail: resRetain.error,
    });

    if (resRetain.success) {
      updated =
        updateIncident(updated.id, {
          retainedInHindsight: true,
          hindsightDocumentId: resRetain.documentId,
          hindsightRetainedAt: new Date().toISOString(),
        }) ?? updated;
    }
  } else {
    addMemoryEvent({
      operation: "retain",
      status: "unavailable",
      bankId: getHindsightConfig().bankId,
      incidentId: updated.id,
      summary: `Skipped Hindsight retention for ${updated.id}: outcome was '${outcome}' (only verified working solutions are stored).`,
    });
  }

  res.json({ incident: updated, retainResult });
});

// Verify or dismiss an incident pattern
app.post("/api/patterns/:id/verify", (req, res) => {
  const { status } = req.body ?? {};
  if (status !== "confirmed" && status !== "dismissed" && status !== "unverified") {
    res.status(400).json({ error: "Invalid pattern verification status." });
    return;
  }
  setPatternStatus(req.params.id, status);
  res.json({ ok: true, id: req.params.id, status });
});

// Memory Explorer payload
app.get("/api/memory", async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : undefined;
  const hindsight = await getHindsightStatus();
  const bankList = hindsight.connected
    ? await listBankMemories(hindsight.bankId, { q, limit: 100 })
    : { available: false, bankId: hindsight.bankId, items: [], total: 0, error: hindsight.error };

  const incidents = listIncidents();
  res.json({
    hindsight,
    bankMemories: bankList.items,
    bankMemoriesError: bankList.error,
    verifiedIncidents: incidents.filter((i) => Boolean(i.verifiedResolution)),
    memoryEvents: listMemoryEvents(),
    patterns: detectIncidentPatterns(incidents),
    latestReflection: getLatestReflection(),
  });
});

// Ad-hoc Hindsight Recall tester
app.post("/api/memory/recall", async (req, res) => {
  const query = typeof req.body?.query === "string" ? req.body.query.trim() : "";
  if (!query) {
    res.status(400).json({ error: "Search query is required." });
    return;
  }
  const recall = await recallIncidentMemories(query);
  addMemoryEvent({
    operation: "recall",
    status: recall.available ? "success" : "unavailable",
    bankId: recall.bankId,
    summary: recall.available
      ? `Explorer recall query "${query.slice(0, 60)}" returned ${recall.results.length} result(s)`
      : `Explorer recall failed: ${recall.error}`,
    resultCount: recall.results.length,
    detail: recall.error,
  });

  if (!recall.available) {
    res.status(503).json({ error: recall.error || "Hindsight is not connected.", results: [] });
    return;
  }
  res.json({ results: recall.results, bankId: recall.bankId });
});

// Live Hindsight Reflect trigger
app.post("/api/memory/reflect", async (req, res) => {
  const query =
    typeof req.body?.query === "string" && req.body.query.trim()
      ? req.body.query.trim()
      : "Analyze all retained incidents. Identify recurring technical failure patterns, affected services, common root causes, and preventive engineering recommendations.";

  const reflection = await reflectOnIncidents(query);
  addMemoryEvent({
    operation: "reflect",
    status: reflection.available ? "success" : "unavailable",
    bankId: reflection.bankId,
    summary: reflection.available
      ? `Reflect synthesized patterns across ${reflection.basedOnCount} memory unit(s)`
      : `Reflect failed: ${reflection.error}`,
    resultCount: reflection.basedOnCount,
    detail: reflection.error,
  });

  if (!reflection.available) {
    res.status(503).json({ error: reflection.error || "Hindsight is not connected." });
    return;
  }

  const saved = {
    text: reflection.text,
    generatedAt: new Date().toISOString(),
    basedOnCount: reflection.basedOnCount,
  };
  saveLatestReflection(saved);
  res.json({ reflection: saved });
});

// Seed the 3 Demo Incidents' verified resolutions into Hindsight
app.post("/api/memory/seed-demo", async (_req, res) => {
  const hindsight = await getHindsightStatus();
  if (!hindsight.connected) {
    res.status(503).json({
      error: hindsight.error || "Hindsight is not connected.",
    });
    return;
  }

  const demoIncidents = listIncidents().filter((i) => i.isDemo && i.verifiedResolution);
  const results: Array<{ id: string; success: boolean; error?: string }> = [];

  for (const inc of demoIncidents) {
    const r = await retainVerifiedIncident(inc);
    results.push({ id: inc.id, success: r.success, error: r.error });
    if (r.success) {
      updateIncident(inc.id, {
        retainedInHindsight: true,
        hindsightDocumentId: r.documentId,
        hindsightRetainedAt: new Date().toISOString(),
      });
    }
    addMemoryEvent({
      operation: "seed",
      status: r.success ? "success" : "error",
      bankId: r.bankId,
      incidentId: inc.id,
      summary: r.success
        ? `Seeded demo incident ${inc.id} (${inc.title}) into Hindsight`
        : `Failed to seed ${inc.id}: ${r.error}`,
      detail: r.error,
    });
  }

  res.json({ results });
});

// Special Hackathon Demonstration: Scenario 1 (Without Memory) vs Scenario 2 (With Memory)
app.post("/api/demo/scenario", async (req, res) => {
  const scenario = req.body?.scenario === "with_memory" ? "with_memory" : "without_memory";
  const sessionKey =
    typeof req.body?.sessionId === "string" && /^[a-z0-9-_]{4,32}$/i.test(req.body.sessionId)
      ? req.body.sessionId
      : "demo";

  const hindsightStatus = await getHindsightStatus();

  const demoNewIncident = {
    id: scenario === "without_memory" ? "DEMO-S1" : "DEMO-S2",
    title: "Order Service Database Connection Timeout",
    affectedService: "order-service",
    severity: "Critical" as Severity,
    timestamp: new Date().toISOString(),
    description:
      "Order placement requests are failing with HTTP 503 after waiting 30 seconds for a PostgreSQL connection from pg-pool during peak traffic.",
    errorLogs: `2026-12-17T08:12:04.221Z ERROR [order-service] ConnectionAcquireTimeoutError: Timed out waiting for client from pg-pool after 30000ms
  at Pool._acquireClient (node_modules/pg-pool/index.js:198:14)
  at OrderRepository.submitOrder (src/repos/orders.ts:112:19)
2026-12-17T08:12:04.225Z WARN  [pg-pool] totalCount=20, idleCount=0, waitingCount=118
2026-12-17T08:12:05.010Z ERROR [order-service] POST /api/v1/orders failed with 503 Service Unavailable`,
  };

  if (scenario === "without_memory") {
    // Use an empty isolated bank when Hindsight is connected so recall genuinely returns 0 results
    const emptyBankId = `recallops-empty-${sessionKey}-${Date.now()}`;
    const recall = hindsightStatus.connected
      ? await recallIncidentMemories(buildRecallQuery(demoNewIncident), emptyBankId)
      : {
          available: false,
          bankId: emptyBankId,
          results: [],
          rawPromptContext: "",
          error: hindsightStatus.error,
        };

    try {
      const analysis = await analyzeIncidentWithGemini({
        incident: demoNewIncident,
        hindsightAvailable: recall.available,
        recalledMemories: recall.results,
        rawMemoryPromptContext: recall.rawPromptContext,
        hindsightError: recall.error,
      });

      res.json({
        scenario: "without_memory",
        bankId: emptyBankId,
        hindsightConnected: hindsightStatus.connected,
        hindsightError: hindsightStatus.error,
        submittedIncident: demoNewIncident,
        recalledMemories: recall.results,
        analysis,
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : "Gemini analysis failed",
      });
    }
    return;
  }

  // Scenario 2: With Previous Memory
  const memoryDemoBankId = `recallops-demo-mem-${sessionKey}`;
  const priorVerifiedIncident: Incident = {
    id: "INC-DEMO-PRIOR",
    title: "Database Connection Timeout in Checkout Service",
    description:
      "E-commerce checkout service failed to acquire database connections under traffic bursts due to pg-pool exhaustion.",
    errorLogs:
      "ERROR [checkout-service] PoolExhaustedException: Unable to acquire pg-pool connection within 30000ms. Active: 20/20, Waiting: 147, Idle: 0.",
    affectedService: "checkout-service",
    severity: "Critical",
    status: "Resolved",
    timestamp: new Date(Date.now() - 86400 * 1000).toISOString(),
    resolvedAt: new Date(Date.now() - 82800 * 1000).toISOString(),
    isDemo: true,
    confirmedRootCause:
      "Connection leak in the retry catch block where pgPool.connect() clients were not released in a finally block, combined with max pool size capped at 20.",
    verifiedResolution:
      "Wrap every pgPool.connect() call in try/finally { client.release(); }, increase pg-pool max to 50, set connectionTimeoutMillis: 5000, and configure idleTimeoutMillis: 15000.",
    feedbackOutcome: "worked",
    feedbackNotes: "Verified fix restored 0% connection errors under 3x load.",
  };

  if (!hindsightStatus.connected) {
    res.status(503).json({
      scenario: "with_memory",
      bankId: memoryDemoBankId,
      hindsightConnected: false,
      hindsightError:
        hindsightStatus.error ||
        "Live Hindsight connection is required to run Scenario 2 without faking memory retrieval.",
      submittedIncident: demoNewIncident,
      recalledMemories: [],
    });
    return;
  }

  // 1. Retain the prior verified incident into Hindsight
  const retainRes = await retainVerifiedIncident(priorVerifiedIncident, memoryDemoBankId);
  addMemoryEvent({
    operation: "retain",
    status: retainRes.success ? "success" : "error",
    bankId: memoryDemoBankId,
    incidentId: priorVerifiedIncident.id,
    summary: retainRes.success
      ? `Demo Scenario 2 retained ${priorVerifiedIncident.id} into ${memoryDemoBankId}`
      : `Demo Scenario 2 retain failed: ${retainRes.error}`,
    detail: retainRes.error,
  });

  if (!retainRes.success) {
    res.status(502).json({
      scenario: "with_memory",
      bankId: memoryDemoBankId,
      hindsightConnected: false,
      hindsightError: retainRes.error,
      submittedIncident: demoNewIncident,
      recalledMemories: [],
    });
    return;
  }

  // 2. Recall from that exact Hindsight bank
  const recall = await recallIncidentMemories(buildRecallQuery(demoNewIncident), memoryDemoBankId);
  addMemoryEvent({
    operation: "recall",
    status: recall.available ? "success" : "error",
    bankId: memoryDemoBankId,
    incidentId: demoNewIncident.id,
    summary: `Demo Scenario 2 recalled ${recall.results.length} memory unit(s) from ${memoryDemoBankId}`,
    resultCount: recall.results.length,
  });

  // 3. Reflect on the bank
  const reflection = await reflectOnIncidents(
    "What verified root cause and exact configuration fix resolved our previous pg-pool database connection timeout?",
    memoryDemoBankId
  );

  // 4. Analyze with Gemini using Hindsight memory
  try {
    const analysis = await analyzeIncidentWithGemini({
      incident: demoNewIncident,
      hindsightAvailable: recall.available,
      recalledMemories: recall.results,
      rawMemoryPromptContext: recall.rawPromptContext,
      hindsightReflection: reflection.text,
    });

    res.json({
      scenario: "with_memory",
      bankId: memoryDemoBankId,
      hindsightConnected: true,
      seededIncident: {
        id: priorVerifiedIncident.id,
        title: priorVerifiedIncident.title,
        rootCause: priorVerifiedIncident.confirmedRootCause!,
        verifiedResolution: priorVerifiedIncident.verifiedResolution!,
        retained: retainRes.success,
      },
      submittedIncident: demoNewIncident,
      recalledMemories: recall.results,
      reflectionText: reflection.text,
      analysis,
      comparison: {
        whatAiKnewBefore:
          "Generic knowledge about database timeouts without knowing your team's specific pg-pool leak pattern or proven pool configuration values.",
        whatItRemembered:
          recall.results.length > 0
            ? `Retrieved ${recall.results.length} verified memory unit(s) from Hindsight (${priorVerifiedIncident.id}): ${recall.results[0].text.slice(0, 220)}`
            : "Retained memory into Hindsight bank, awaiting index visibility.",
        whatItLearned:
          "This organization's pg-pool 30000ms timeouts with max=20 and waitingCount>100 previously stemmed from unreleased clients in retry error handlers.",
        howRecommendationImproved:
          "Instead of generic troubleshooting advice, Gemini grounded its recommendation directly in the verified try/finally client.release() fix and exact pg-pool sizing (max: 50, connectionTimeoutMillis: 5000).",
      },
    });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : "Gemini analysis failed",
    });
  }
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("/{*path}", (_req, res) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build output not found. Run npm run build first.");
      }
    });
  }

  app.listen(port, "0.0.0.0", () => {
    console.log(`RecallOps AI server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start RecallOps AI server:", err);
  process.exit(1);
});
