import {
  HindsightClient,
  HindsightError,
  recallResponseToPromptString,
} from "@vectorize-io/hindsight-client";
import type { HindsightStatus, Incident, RecalledMemory } from "../src/types.ts";

const DEFAULT_CLOUD_URL = "https://api.hindsight.vectorize.io";
const DEFAULT_LOCAL_URL = "http://localhost:8888";
const DEFAULT_BANK_ID = "recallops-incidents";

export function getHindsightConfig() {
  const apiKey = process.env.HINDSIGHT_API_KEY?.trim() || "";
  const explicitUrl = process.env.HINDSIGHT_API_URL?.trim() || "";
  const bankId = process.env.HINDSIGHT_BANK_ID?.trim() || DEFAULT_BANK_ID;

  // If user configured an API key without explicit URL, target Hindsight Cloud.
  // If explicit URL is set, use it. Otherwise fall back to probing local Docker URL.
  const baseUrl = explicitUrl || (apiKey ? DEFAULT_CLOUD_URL : DEFAULT_LOCAL_URL);
  const configured = Boolean(explicitUrl || apiKey);

  return { baseUrl, apiKey, bankId, configured };
}

function createClient(baseUrl: string, apiKey: string): HindsightClient {
  return new HindsightClient({
    baseUrl,
    ...(apiKey ? { apiKey } : {}),
    userAgent: "recallops-ai/1.0.0",
    maxAttempts: 2,
  });
}

function formatHindsightError(err: unknown): string {
  if (err instanceof HindsightError) {
    if (err.statusCode === 401 || err.statusCode === 403) {
      return `Hindsight authentication failed (HTTP ${err.statusCode}). Verify HINDSIGHT_API_KEY.`;
    }
    if (err.message.includes("fetch failed") || err.message.includes("ECONNREFUSED")) {
      return "Could not reach Hindsight server. Configure HINDSIGHT_API_URL and HINDSIGHT_API_KEY in Settings > Secrets, or run Hindsight locally on port 8888.";
    }
    return `Hindsight API error (${err.statusCode ?? "unknown"}): ${err.message}`;
  }
  if (err instanceof Error) {
    if (err.name === "AbortError" || err.name === "TimeoutError") {
      return "Hindsight connection timed out.";
    }
    if (err.message.includes("ECONNREFUSED") || err.message.includes("fetch failed")) {
      return "Could not reach Hindsight server. Configure HINDSIGHT_API_URL and HINDSIGHT_API_KEY in Settings > Secrets, or run Hindsight locally on port 8888.";
    }
    return err.message;
  }
  return "Unknown error communicating with Hindsight.";
}

export async function ensureIncidentBank(
  client: HindsightClient,
  bankId: string
): Promise<void> {
  try {
    await client.createBank(bankId, {
      name: "RecallOps AI Incident Memory",
      reflectMission:
        "You are the persistent engineering incident memory for RecallOps AI. Retain verified root causes, error log signatures, affected services, and proven resolutions. Never treat unverified hypotheses as confirmed fixes.",
      retainMission:
        "Extract technical error signatures, affected service names, confirmed root causes, and verified remediation steps from resolved software engineering incidents.",
      enableObservations: true,
    });
  } catch (err) {
    // Bank creation may fail on read-only or restricted tokens; surface only if fatal later
    if (err instanceof HindsightError && (err.statusCode === 401 || err.statusCode === 403)) {
      throw err;
    }
  }
}

export async function getHindsightStatus(bankIdOverride?: string): Promise<HindsightStatus> {
  const cfg = getHindsightConfig();
  const bankId = bankIdOverride || cfg.bankId;
  const checkedAt = new Date().toISOString();

  // If targeting Cloud without an API key, do not report connected
  if (cfg.baseUrl.includes("vectorize.io") && !cfg.apiKey) {
    return {
      configured: cfg.configured,
      connected: false,
      baseUrl: cfg.baseUrl,
      bankId,
      apiKeyConfigured: false,
      error:
        "HINDSIGHT_API_KEY is not set. Add HINDSIGHT_API_KEY (and optional HINDSIGHT_API_URL) in Settings > Secrets or .env to connect Hindsight Cloud, or run Hindsight locally via Docker on http://localhost:8888.",
      checkedAt,
    };
  }

  const client = createClient(cfg.baseUrl, cfg.apiKey);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);

  try {
    const version = await client.getVersion({ signal: controller.signal });
    let memoryCount: number | undefined;
    try {
      const list = await client.listMemories(bankId, {
        limit: 1,
        signal: controller.signal,
      });
      memoryCount = list.total;
    } catch {
      // Bank might not exist yet; attempt to create if connected
      try {
        await ensureIncidentBank(client, bankId);
        const list = await client.listMemories(bankId, {
          limit: 1,
          signal: controller.signal,
        });
        memoryCount = list.total;
      } catch {
        memoryCount = 0;
      }
    }

    return {
      configured: true,
      connected: true,
      baseUrl: cfg.baseUrl,
      bankId,
      apiKeyConfigured: Boolean(cfg.apiKey),
      apiVersion: version.api_version,
      features: version.features as Record<string, boolean> | undefined,
      memoryCount,
      checkedAt,
    };
  } catch (err) {
    return {
      configured: cfg.configured,
      connected: false,
      baseUrl: cfg.baseUrl,
      bankId,
      apiKeyConfigured: Boolean(cfg.apiKey),
      error: formatHindsightError(err),
      checkedAt,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function recallIncidentMemories(
  query: string,
  bankIdOverride?: string
): Promise<{
  available: boolean;
  bankId: string;
  results: RecalledMemory[];
  rawPromptContext: string;
  error?: string;
}> {
  const cfg = getHindsightConfig();
  const bankId = bankIdOverride || cfg.bankId;

  if (cfg.baseUrl.includes("vectorize.io") && !cfg.apiKey) {
    return {
      available: false,
      bankId,
      results: [],
      rawPromptContext: "",
      error: "Hindsight API key not configured.",
    };
  }

  const client = createClient(cfg.baseUrl, cfg.apiKey);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    await ensureIncidentBank(client, bankId);
    const response = await client.recall(bankId, query, {
      budget: "mid",
      maxTokens: 2048,
      includeEntities: true,
      includeSourceFacts: true,
      signal: controller.signal,
    });

    const results: RecalledMemory[] = (response.results ?? []).map((r) => ({
      id: r.id,
      text: r.text,
      type: r.type,
      context: r.context,
      occurredStart: r.occurred_start,
      documentId: r.document_id,
      metadata: r.metadata,
      tags: r.tags,
      score: r.scores?.final ?? r.scores?.reranker ?? r.scores?.semantic ?? null,
    }));

    const rawPromptContext =
      results.length > 0 ? recallResponseToPromptString(response) : "";

    return {
      available: true,
      bankId,
      results,
      rawPromptContext,
    };
  } catch (err) {
    return {
      available: false,
      bankId,
      results: [],
      rawPromptContext: "",
      error: formatHindsightError(err),
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function retainVerifiedIncident(
  incident: Incident,
  bankIdOverride?: string
): Promise<{
  success: boolean;
  bankId: string;
  documentId: string;
  itemsCount?: number;
  error?: string;
}> {
  const cfg = getHindsightConfig();
  const bankId = bankIdOverride || cfg.bankId;
  const documentId = `incident-${incident.id}`;

  if (!incident.verifiedResolution || !incident.confirmedRootCause) {
    return {
      success: false,
      bankId,
      documentId,
      error:
        "Only incidents with both a confirmed root cause and verified resolution may be retained in Hindsight memory.",
    };
  }

  if (cfg.baseUrl.includes("vectorize.io") && !cfg.apiKey) {
    return {
      success: false,
      bankId,
      documentId,
      error: "Hindsight API key not configured.",
    };
  }

  const client = createClient(cfg.baseUrl, cfg.apiKey);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  const memoryDocument = [
    `Verified Incident Record: ${incident.id} — ${incident.title}`,
    `Affected Service: ${incident.affectedService}`,
    `Severity: ${incident.severity}`,
    `Occurred At: ${incident.timestamp}`,
    `Description: ${incident.description}`,
    `Error Logs Signature:\n${incident.errorLogs.slice(0, 1200)}`,
    `Confirmed Root Cause: ${incident.confirmedRootCause}`,
    `Verified Resolution (Engineer Confirmed Worked): ${incident.verifiedResolution}`,
    incident.feedbackNotes ? `Engineer Notes: ${incident.feedbackNotes}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const sanitizedService = incident.affectedService
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "-");

  try {
    await ensureIncidentBank(client, bankId);
    const res = await client.retain(bankId, memoryDocument, {
      documentId,
      timestamp: new Date(incident.resolvedAt || incident.timestamp),
      context: `Verified production incident resolution for ${incident.affectedService} (${incident.id})`,
      metadata: {
        incident_id: incident.id,
        title: incident.title,
        service: incident.affectedService,
        severity: incident.severity,
        confirmed_root_cause: incident.confirmedRootCause.slice(0, 400),
        verified_resolution: incident.verifiedResolution.slice(0, 400),
        verified: "true",
      },
      tags: [
        `service:${sanitizedService}`,
        `severity:${incident.severity.toLowerCase()}`,
        "verified-resolution",
      ],
      async: false,
      signal: controller.signal,
    });

    return {
      success: Boolean(res.success),
      bankId,
      documentId,
      itemsCount: res.items_count,
    };
  } catch (err) {
    return {
      success: false,
      bankId,
      documentId,
      error: formatHindsightError(err),
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function reflectOnIncidents(
  query: string,
  bankIdOverride?: string,
  context?: string
): Promise<{
  available: boolean;
  bankId: string;
  text: string;
  basedOnCount: number;
  error?: string;
}> {
  const cfg = getHindsightConfig();
  const bankId = bankIdOverride || cfg.bankId;

  if (cfg.baseUrl.includes("vectorize.io") && !cfg.apiKey) {
    return {
      available: false,
      bankId,
      text: "",
      basedOnCount: 0,
      error: "Hindsight API key not configured.",
    };
  }

  const client = createClient(cfg.baseUrl, cfg.apiKey);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    await ensureIncidentBank(client, bankId);
    const res = await client.reflect(bankId, query, {
      budget: "mid",
      context:
        context ||
        "Identify recurring failure patterns, shared root causes, and proven remediation strategies across retained engineering incidents.",
      includeFacts: true,
      signal: controller.signal,
    });

    const basedOnMemories = res.based_on?.memories?.length ?? 0;

    return {
      available: true,
      bankId,
      text: res.text || "",
      basedOnCount: basedOnMemories,
    };
  } catch (err) {
    return {
      available: false,
      bankId,
      text: "",
      basedOnCount: 0,
      error: formatHindsightError(err),
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function listBankMemories(
  bankIdOverride?: string,
  options?: { q?: string; type?: string; limit?: number }
): Promise<{
  available: boolean;
  bankId: string;
  items: Array<{
    id: string;
    text: string;
    factType: string;
    context?: string | null;
    documentId?: string | null;
    occurredStart?: string | null;
    tags?: string[] | null;
    metadata?: Record<string, string> | null;
  }>;
  total: number;
  error?: string;
}> {
  const cfg = getHindsightConfig();
  const bankId = bankIdOverride || cfg.bankId;

  if (cfg.baseUrl.includes("vectorize.io") && !cfg.apiKey) {
    return {
      available: false,
      bankId,
      items: [],
      total: 0,
      error: "Hindsight API key not configured.",
    };
  }

  const client = createClient(cfg.baseUrl, cfg.apiKey);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    await ensureIncidentBank(client, bankId);
    const res = await client.listMemories(bankId, {
      limit: options?.limit ?? 100,
      q: options?.q,
      type: options?.type,
      signal: controller.signal,
    });

    return {
      available: true,
      bankId,
      total: res.total,
      items: (res.items ?? []).map((item) => ({
        id: item.id,
        text: item.text ?? "",
        factType: item.fact_type ?? "world",
        context: item.context,
        documentId: item.document_id,
        occurredStart: item.occurred_start,
        tags: item.tags,
        metadata: item.metadata
          ? Object.fromEntries(
              Object.entries(item.metadata).map(([k, v]) => [k, String(v ?? "")])
            )
          : null,
      })),
    };
  } catch (err) {
    return {
      available: false,
      bankId,
      items: [],
      total: 0,
      error: formatHindsightError(err),
    };
  } finally {
    clearTimeout(timeout);
  }
}
