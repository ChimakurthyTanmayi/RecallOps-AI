import { useState, type FormEvent } from "react";
import { Loader2, Send } from "lucide-react";
import type { Incident, Severity } from "../types.ts";

interface NewIncidentViewProps {
  onSubmitted: (incident: Incident, warning?: string) => void;
}

const SAMPLE_PRESETS: Array<{
  label: string;
  title: string;
  affectedService: string;
  severity: Severity;
  description: string;
  errorLogs: string;
}> = [
  {
    label: "Database Pool Timeout",
    title: "Checkout Database Connection Pool Exhaustion",
    affectedService: "checkout-service",
    severity: "Critical",
    description:
      "Customers receive 503 errors during checkout because the service times out waiting for PostgreSQL connections from pg-pool.",
    errorLogs: `2026-12-17T08:15:22.104Z ERROR [checkout-service] ConnectionAcquireTimeoutError: Timed out waiting for client from pg-pool after 30000ms
  at pgPool.connect (node_modules/pg-pool/index.js:214:11)
  at CheckoutRepository.finalizeOrder (src/repos/checkout.ts:104:19)
2026-12-17T08:15:22.109Z WARN  [pg-pool] Active connections: 20/20, Waiting requests: 132, Idle: 0
2026-12-17T08:15:23.004Z ERROR [checkout-service] HTTP 503 Service Unavailable on POST /api/v2/checkout`,
  },
  {
    label: "Payment Gateway 504",
    title: "Payment Authorization Gateway Timeout",
    affectedService: "payment-gateway",
    severity: "High",
    description:
      "Payment authorization requests are failing with 504 Gateway Timeout after upstream processor latency climbed past 5 seconds.",
    errorLogs: `2026-12-17T08:20:10.440Z ERROR [api-gateway] upstream timed out (110: Connection timed out) while reading response header from upstream
  upstream: "http://payment-processor.internal:8080/v1/authorize"
2026-12-17T08:20:10.448Z WARN  [payment-gateway] Circuit breaker OPEN after 18 consecutive read timeouts (>5000ms)
2026-12-17T08:20:11.012Z ERROR [api-gateway] HTTP 504 Gateway Timeout returned to client`,
  },
  {
    label: "Deployment Config Crash",
    title: "API Server CrashLoopBackOff After Config Rollout",
    affectedService: "api-server",
    severity: "High",
    description:
      "Production pods fail health checks immediately after deploying v2.14.0 because startup environment validation aborts.",
    errorLogs: `2026-12-17T08:25:01.009Z FATAL [k8s-deployment] StartupConfigurationError: Missing required env var REDIS_TLS_CA_CERT
  at validateConfig (src/config/env.ts:41:11)
2026-12-17T08:25:01.182Z ERROR [kubelet] Back-off restarting failed container api-server in pod api-server-6c99d4f7c-k28pq`,
  },
];

function toLocalDatetimeValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function NewIncidentView({ onSubmitted }: NewIncidentViewProps) {
  const [title, setTitle] = useState("");
  const [affectedService, setAffectedService] = useState("");
  const [severity, setSeverity] = useState<Severity>("High");
  const [timestamp, setTimestamp] = useState(() => toLocalDatetimeValue(new Date()));
  const [description, setDescription] = useState("");
  const [errorLogs, setErrorLogs] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const applyPreset = (preset: (typeof SAMPLE_PRESETS)[number]) => {
    setTitle(preset.title);
    setAffectedService(preset.affectedService);
    setSeverity(preset.severity);
    setDescription(preset.description);
    setErrorLogs(preset.errorLogs);
    setTimestamp(toLocalDatetimeValue(new Date()));
    setErrorMsg(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/incidents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          affectedService,
          severity,
          timestamp: new Date(timestamp).toISOString(),
          description,
          errorLogs,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || "Failed to submit incident.");
      }
      onSubmitted(payload.incident, payload.geminiError);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to submit incident.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="rounded-xl bg-[#111A2E] border border-slate-800 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-800">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-50">
              Submit Incident for AI Investigation
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              RecallOps AI queries Hindsight for similar resolved incidents and analyzes your logs with Google Gemini.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {SAMPLE_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyPreset(preset)}
                className="px-3 py-1.5 rounded-lg border border-slate-700 hover:border-sky-500/50 hover:bg-slate-800 text-xs font-medium text-slate-300 transition-colors whitespace-nowrap"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="pt-6 space-y-5">
          {errorMsg && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="md:col-span-2">
              <label htmlFor="inc-title" className="block text-xs font-medium text-slate-300 mb-1.5">
                Incident Title
              </label>
              <input
                id="inc-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Database Connection Pool Timeout in Checkout Service"
                className="w-full rounded-lg bg-[#0B1120] border border-slate-700 focus:border-sky-500 focus:outline-none px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500"
              />
            </div>

            <div>
              <label htmlFor="inc-service" className="block text-xs font-medium text-slate-300 mb-1.5">
                Affected Service
              </label>
              <input
                id="inc-service"
                type="text"
                required
                value={affectedService}
                onChange={(e) => setAffectedService(e.target.value)}
                placeholder="e.g., checkout-service, payment-gateway"
                className="w-full rounded-lg bg-[#0B1120] border border-slate-700 focus:border-sky-500 focus:outline-none px-3.5 py-2.5 text-sm font-mono text-slate-100 placeholder:text-slate-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="inc-severity" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Severity
                </label>
                <select
                  id="inc-severity"
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as Severity)}
                  className="w-full rounded-lg bg-[#0B1120] border border-slate-700 focus:border-sky-500 focus:outline-none px-3 py-2.5 text-sm text-slate-100"
                >
                  <option value="Critical">Critical</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>

              <div>
                <label htmlFor="inc-timestamp" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Timestamp
                </label>
                <input
                  id="inc-timestamp"
                  type="datetime-local"
                  required
                  value={timestamp}
                  onChange={(e) => setTimestamp(e.target.value)}
                  className="w-full rounded-lg bg-[#0B1120] border border-slate-700 focus:border-sky-500 focus:outline-none px-3 py-2.5 text-xs font-mono text-slate-100"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="inc-description" className="block text-xs font-medium text-slate-300 mb-1.5">
                Incident Description
              </label>
              <textarea
                id="inc-description"
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe symptoms, customer impact, recent deployments, and observed behavior..."
                className="w-full rounded-lg bg-[#0B1120] border border-slate-700 focus:border-sky-500 focus:outline-none px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="inc-logs" className="block text-xs font-medium text-slate-300 mb-1.5">
                Error Logs & Stack Traces
              </label>
              <textarea
                id="inc-logs"
                rows={7}
                value={errorLogs}
                onChange={(e) => setErrorLogs(e.target.value)}
                placeholder="Paste raw application logs, stack traces, or gateway error outputs..."
                className="w-full rounded-lg bg-[#0B1120] border border-slate-700 focus:border-sky-500 focus:outline-none px-3.5 py-2.5 text-xs font-mono leading-relaxed text-slate-100 placeholder:text-slate-500"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-slate-800">
            <p className="text-xs text-slate-400">
              Workflow: Hindsight Recall → Gemini Analysis → Engineer Verification → Hindsight Retain
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Investigating with Hindsight & Gemini...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>Run AI Investigation</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
