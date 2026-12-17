import fs from "fs";
import path from "path";
import type { Incident, MemoryEvent, PatternInsight } from "../src/types.ts";

interface StoreSchema {
  nextIncidentNumber: number;
  incidents: Incident[];
  memoryEvents: MemoryEvent[];
  patternStatuses: Record<string, "unverified" | "confirmed" | "dismissed">;
  latestReflection: {
    text: string;
    generatedAt: string;
    basedOnCount?: number;
  } | null;
}

const DATA_DIR = path.resolve(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "recallops-db.json");

const DEMO_INCIDENTS: Incident[] = [
  {
    id: "INC-001",
    title: "Database Connection Timeout",
    description:
      "E-commerce application cannot connect to the database during checkout bursts. Connection requests block until the 30-second acquisition timeout expires.",
    errorLogs: `2026-12-14T14:22:08.412Z ERROR [checkout-service] PoolExhaustedException: Unable to acquire JDBC/pg-pool connection within 30000ms
  at pgPool.connect (node_modules/pg-pool/index.js:214:11)
  at CheckoutRepository.createOrder (src/repos/checkout.ts:89:22)
2026-12-14T14:22:08.415Z WARN  [pg-pool] Active connections: 20/20, Waiting requests: 147, Idle: 0
2026-12-14T14:22:09.103Z ERROR [checkout-service] HTTP 503 Service Unavailable on POST /api/v2/checkout`,
    affectedService: "checkout-service",
    severity: "Critical",
    status: "Resolved",
    timestamp: "2026-12-14T14:22:00.000Z",
    isDemo: true,
    possibleCause: "Database connection pool exhaustion.",
    confirmedRootCause:
      "Database connection pool exhaustion caused by unclosed transaction clients in the retry error handler and an undersized max pool limit (20) for peak traffic.",
    verifiedResolution:
      "Fix connection leaks by releasing pool clients inside a finally block and adjust connection pool configuration (max: 50, idleTimeoutMillis: 15000, connectionTimeoutMillis: 5000).",
    feedbackOutcome: "worked",
    feedbackNotes:
      "Demonstration sample incident. Verified resolution reduced checkout p99 latency back below 120ms.",
    resolvedAt: "2026-12-14T15:05:00.000Z",
    retainedInHindsight: false,
    recalledMemories: [],
  },
  {
    id: "INC-002",
    title: "API Gateway Timeout",
    description:
      "Requests to the payment API are timing out at the API gateway with 504 Gateway Timeout responses under moderate load.",
    errorLogs: `2026-12-15T09:41:12.190Z ERROR [api-gateway] upstream timed out (110: Connection timed out) while reading response header from upstream
  upstream: "http://payment-processor.internal:8080/v1/authorize", request: "POST /payments/authorize HTTP/1.1"
2026-12-15T09:41:12.194Z WARN  [payment-gateway] Circuit breaker HALF-OPEN: 42% of calls exceeded 5000ms threshold
2026-12-15T09:41:13.002Z ERROR [api-gateway] 504 Gateway Timeout returned to client (trace_id=9b22f0a1)`,
    affectedService: "payment-gateway",
    severity: "High",
    status: "Resolved",
    timestamp: "2026-12-15T09:41:00.000Z",
    isDemo: true,
    possibleCause: "Upstream service latency.",
    confirmedRootCause:
      "Upstream payment processor latency spike combined with uncalibrated gateway read timeouts and missing circuit-breaker fallback.",
    verifiedResolution:
      "Investigate upstream service performance, add p95 latency alerting on payment-processor, and configure appropriate timeout handling with bounded retries and circuit breaker thresholds.",
    feedbackOutcome: "worked",
    feedbackNotes:
      "Demonstration sample incident. Circuit breaker prevented cascading worker thread starvation.",
    resolvedAt: "2026-12-15T10:30:00.000Z",
    retainedInHindsight: false,
    recalledMemories: [],
  },
  {
    id: "INC-003",
    title: "Deployment Failure",
    description:
      "Application deployment fails immediately after a configuration update; new Kubernetes pods enter CrashLoopBackOff during startup.",
    errorLogs: `2026-12-16T18:05:44.011Z FATAL [k8s-deployment] StartupConfigurationError: Required environment variable SESSION_SIGNING_SECRET is undefined
  at loadRuntimeConfig (src/config/env.ts:34:9)
  at bootstrapServer (src/index.ts:12:18)
2026-12-16T18:05:44.112Z ERROR [kubelet] Back-off restarting failed container api-server in pod api-server-7d9c6f8b4-x92kp`,
    affectedService: "api-server",
    severity: "High",
    status: "Resolved",
    timestamp: "2026-12-16T18:05:00.000Z",
    isDemo: true,
    possibleCause: "Missing environment variable.",
    confirmedRootCause:
      "Missing required environment variable SESSION_SIGNING_SECRET in the production Helm values secret mapping after configuration refactor.",
    verifiedResolution:
      "Restore the required configuration secret in the deployment manifest and validate deployment settings in CI pre-flight schema checks before rollout.",
    feedbackOutcome: "worked",
    feedbackNotes:
      "Demonstration sample incident. Added startup config schema validation to CI pipeline.",
    resolvedAt: "2026-12-16T18:28:00.000Z",
    retainedInHindsight: false,
    recalledMemories: [],
  },
];

function createDefaultStore(): StoreSchema {
  return {
    nextIncidentNumber: 4,
    incidents: DEMO_INCIDENTS,
    memoryEvents: [],
    patternStatuses: {},
    latestReflection: null,
  };
}

function ensureStoreFile(): StoreSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const initial = createDefaultStore();
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, "utf8");
    const parsed = JSON.parse(raw) as StoreSchema;
    if (!Array.isArray(parsed.incidents)) {
      throw new Error("Invalid DB schema");
    }
    return {
      nextIncidentNumber: parsed.nextIncidentNumber ?? parsed.incidents.length + 1,
      incidents: parsed.incidents,
      memoryEvents: Array.isArray(parsed.memoryEvents) ? parsed.memoryEvents : [],
      patternStatuses: parsed.patternStatuses ?? {},
      latestReflection: parsed.latestReflection ?? null,
    };
  } catch {
    const fallback = createDefaultStore();
    fs.writeFileSync(DB_PATH, JSON.stringify(fallback, null, 2), "utf8");
    return fallback;
  }
}

function writeStore(store: StoreSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), "utf8");
  fs.renameSync(tmpPath, DB_PATH);
}

export function listIncidents(): Incident[] {
  const store = ensureStoreFile();
  return [...store.incidents].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
}

export function getIncidentById(id: string): Incident | undefined {
  const store = ensureStoreFile();
  return store.incidents.find((inc) => inc.id === id);
}

export function createIncident(
  input: Omit<Incident, "id" | "status" | "isDemo"> & { isDemo?: boolean; status?: Incident["status"] }
): Incident {
  const store = ensureStoreFile();
  const num = store.nextIncidentNumber;
  store.nextIncidentNumber += 1;
  const id = `INC-${String(num).padStart(3, "0")}`;
  const incident: Incident = {
    ...input,
    id,
    status: input.status ?? "Investigating",
    isDemo: input.isDemo ?? false,
  };
  store.incidents.unshift(incident);
  writeStore(store);
  return incident;
}

export function updateIncident(id: string, patch: Partial<Incident>): Incident | undefined {
  const store = ensureStoreFile();
  const idx = store.incidents.findIndex((inc) => inc.id === id);
  if (idx === -1) return undefined;
  const updated: Incident = { ...store.incidents[idx], ...patch, id };
  store.incidents[idx] = updated;
  writeStore(store);
  return updated;
}

export function addMemoryEvent(event: Omit<MemoryEvent, "id" | "timestamp">): MemoryEvent {
  const store = ensureStoreFile();
  const entry: MemoryEvent = {
    ...event,
    id: `MEM-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
  };
  store.memoryEvents.unshift(entry);
  if (store.memoryEvents.length > 200) {
    store.memoryEvents = store.memoryEvents.slice(0, 200);
  }
  writeStore(store);
  return entry;
}

export function listMemoryEvents(): MemoryEvent[] {
  const store = ensureStoreFile();
  return store.memoryEvents;
}

export function saveLatestReflection(reflection: {
  text: string;
  generatedAt: string;
  basedOnCount?: number;
}): void {
  const store = ensureStoreFile();
  store.latestReflection = reflection;
  writeStore(store);
}

export function getLatestReflection() {
  return ensureStoreFile().latestReflection;
}

export function setPatternStatus(
  patternId: string,
  status: "unverified" | "confirmed" | "dismissed"
): void {
  const store = ensureStoreFile();
  store.patternStatuses[patternId] = status;
  writeStore(store);
}

export function detectIncidentPatterns(incidents: Incident[]): PatternInsight[] {
  const store = ensureStoreFile();
  const clusters: Array<{
    id: string;
    title: string;
    category: string;
    keywords: RegExp;
    description: string;
    suggestedPreventiveAction: string;
  }> = [
    {
      id: "pat-db-pool-timeout",
      title: "Recurring Database Connection Timeouts",
      category: "Database & Connection Pooling",
      keywords: /pool|connection\s+timeout|jdbc|pg-pool|econnrefused|too many clients|database/i,
      description:
        "Multiple incidents show connection acquisition timeouts or pool exhaustion under load spikes.",
      suggestedPreventiveAction:
        "Audit query/transaction release paths, enforce connection timeout budgets, and add pool saturation alerts.",
    },
    {
      id: "pat-api-gateway-latency",
      title: "Recurring API Gateway & Upstream Timeouts",
      category: "API & Service Mesh Latency",
      keywords: /gateway\s+timeout|504|upstream\s+timed\s+out|circuit\s+breaker|payment/i,
      description:
        "Upstream latency spikes are propagating to gateway edges without adequate circuit breaking.",
      suggestedPreventiveAction:
        "Standardize upstream timeouts, configure circuit breakers, and isolate slow endpoints onto dedicated worker pools.",
    },
    {
      id: "pat-deployment-config",
      title: "Repeated Deployment & Configuration Failures",
      category: "Deployment & Configuration Drift",
      keywords: /deployment|crashloopbackoff|environment\s+variable|config|helm|startupconfigurationerror/i,
      description:
        "Rollouts have failed due to missing or unvalidated environment configuration at container startup.",
      suggestedPreventiveAction:
        "Add pre-deploy environment schema validation in CI/CD before rolling out new replica sets.",
    },
  ];

  const detected: PatternInsight[] = [];

  for (const cluster of clusters) {
    const matching = incidents.filter((inc) =>
      cluster.keywords.test(`${inc.title} ${inc.description} ${inc.errorLogs} ${inc.confirmedRootCause ?? ""}`)
    );
    if (matching.length >= 1) {
      const services = Array.from(new Set(matching.map((m) => m.affectedService)));
      detected.push({
        id: cluster.id,
        title: cluster.title,
        category: cluster.category,
        affectedServices: services,
        incidentIds: matching.map((m) => m.id),
        occurrences: matching.length,
        description: cluster.description,
        suggestedPreventiveAction: cluster.suggestedPreventiveAction,
        source: "incident_cluster",
        verificationStatus: store.patternStatuses[cluster.id] ?? "unverified",
        detectedAt: matching[0].timestamp,
      });
    }
  }

  return detected;
}
