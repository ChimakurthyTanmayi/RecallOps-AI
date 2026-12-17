import { useState } from "react";
import { CheckCircle2, Loader2, RefreshCw, Terminal, XCircle } from "lucide-react";
import type { HealthResponse } from "../types.ts";

interface SettingsViewProps {
  health: HealthResponse | null;
  onRecheck: () => Promise<void>;
}

export function SettingsView({ health, onRecheck }: SettingsViewProps) {
  const [checking, setChecking] = useState(false);

  const handleCheck = async () => {
    setChecking(true);
    try {
      await onRecheck();
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      {/* Live Integration Status */}
      <section className="rounded-xl bg-[#111A2E] border border-slate-800 p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-50">
              Platform Integration Status
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              All API credentials remain strictly server-side via environment variables and Secrets.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCheck}
            disabled={checking}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-55 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          >
            {checking ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>Test Connections</span>
          </button>
        </div>

        <div className="divide-y divide-slate-800/80 text-sm">
          {/* Gemini */}
          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="font-medium text-slate-100">Google Gemini API</p>
              <p className="text-xs text-slate-400">
                Powers server-side error log analysis, root cause hypotheses, and memory-grounded recommendations.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-medium shrink-0">
              {health?.geminiConfigured ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                  <span className="text-emerald-400">Configured</span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 text-amber-400" aria-hidden="true" />
                  <span className="text-amber-400">GEMINI_API_KEY missing</span>
                </>
              )}
            </div>
          </div>

          {/* Hindsight */}
          <div className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="font-medium text-slate-100">Hindsight by Vectorize</p>
              <p className="text-xs text-slate-400">
                Endpoint:{" "}
                <span className="font-mono text-slate-200">
                  {health?.hindsight.baseUrl ?? "http://localhost:8888"}
                </span>{" "}
                · Bank:{" "}
                <span className="font-mono text-slate-200">
                  {health?.hindsight.bankId ?? "recallops-incidents"}
                </span>
              </p>
              {health?.hindsight.error && (
                <p className="text-xs text-amber-300 pt-1">{health.hindsight.error}</p>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs font-medium shrink-0">
              {health?.hindsight.connected ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                  <span className="text-emerald-400">
                    Connected ({health.hindsight.apiVersion ?? "live"})
                  </span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 text-amber-400" aria-hidden="true" />
                  <span className="text-amber-400">Not Connected</span>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Configuration Instructions */}
      <section className="rounded-xl bg-[#111A2E] border border-slate-800 p-6 space-y-5">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-sky-400" aria-hidden="true" />
          <h3 className="font-display text-base font-semibold text-slate-100">
            Hindsight & Environment Setup Instructions
          </h3>
        </div>

        <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
          <div className="space-y-2">
            <p className="font-medium text-slate-100 text-sm">
              Option A: Connect Hindsight Cloud (Vectorize)
            </p>
            <p className="text-slate-400">
              Add these variables in your platform Secrets panel or local <span className="font-mono text-slate-200">.env</span> file, then restart the server:
            </p>
            <pre className="rounded-lg bg-[#0B1120] border border-slate-800 p-4 font-mono text-slate-200 overflow-x-auto">
{`HINDSIGHT_API_URL="https://api.hindsight.vectorize.io"
HINDSIGHT_API_KEY="your-hindsight-api-key"
HINDSIGHT_BANK_ID="recallops-incidents"`}
            </pre>
          </div>

          <div className="space-y-2">
            <p className="font-medium text-slate-100 text-sm">
              Option B: Run Open-Source Hindsight Locally via Docker
            </p>
            <p className="text-slate-400">
              RecallOps AI automatically probes <span className="font-mono text-slate-200">http://localhost:8888</span> when no cloud API key is configured:
            </p>
            <pre className="rounded-lg bg-[#0B1120] border border-slate-800 p-4 font-mono text-slate-200 overflow-x-auto">
{`docker run --rm -it -p 8888:8888 \\
  -e HINDSIGHT_API_LLM_API_KEY="$GEMINI_API_KEY" \\
  ghcr.io/vectorize-io/hindsight:latest`}
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
}
