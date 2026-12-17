import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  BrainCircuit,
  Database,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import type { MemoryExplorerPayload, RecalledMemory } from "../types.ts";

interface MemoryExplorerViewProps {
  data: MemoryExplorerPayload | null;
  loading: boolean;
  onRefresh: () => Promise<void>;
  onNavigateSettings: () => void;
}

export function MemoryExplorerView({
  data,
  loading,
  onRefresh,
  onNavigateSettings,
}: MemoryExplorerViewProps) {
  const [recallQuery, setRecallQuery] = useState("");
  const [recalling, setRecalling] = useState(false);
  const [recallResults, setRecallResults] = useState<RecalledMemory[] | null>(null);
  const [recallError, setRecallError] = useState<string | null>(null);

  const [reflecting, setReflecting] = useState(false);
  const [reflectError, setReflectError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const handleRecallSearch = async (e: FormEvent) => {
    e.preventDefault();
    if (!recallQuery.trim()) return;
    setRecalling(true);
    setRecallError(null);
    try {
      const res = await fetch("/api/memory/recall", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: recallQuery }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || "Recall query failed.");
      }
      setRecallResults(payload.results ?? []);
      await onRefresh();
    } catch (err) {
      setRecallError(err instanceof Error ? err.message : "Recall query failed.");
    } finally {
      setRecalling(false);
    }
  };

  const handleReflect = async () => {
    setReflecting(true);
    setReflectError(null);
    setActionMsg(null);
    try {
      const res = await fetch("/api/memory/reflect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || "Hindsight Reflect failed.");
      }
      setActionMsg("Hindsight Reflect completed across retained incident memories.");
      await onRefresh();
    } catch (err) {
      setReflectError(err instanceof Error ? err.message : "Hindsight Reflect failed.");
    } finally {
      setReflecting(false);
    }
  };

  const handleSeedDemo = async () => {
    setSeeding(true);
    setActionMsg(null);
    setReflectError(null);
    try {
      const res = await fetch("/api/memory/seed-demo", { method: "POST" });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || "Failed to seed demo memories.");
      }
      const okCount = (payload.results ?? []).filter((r: { success: boolean }) => r.success).length;
      setActionMsg(`Retained ${okCount} demonstration incident resolution(s) into Hindsight.`);
      await onRefresh();
    } catch (err) {
      setReflectError(err instanceof Error ? err.message : "Failed to seed demo memories.");
    } finally {
      setSeeding(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-28 rounded-xl bg-[#111A2E] border border-slate-800" />
        <div className="h-64 rounded-xl bg-[#111A2E] border border-slate-800" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-xl bg-[#111A2E] border border-slate-800 p-8 text-center text-sm text-slate-400">
        Unable to load Memory Explorer.
      </div>
    );
  }

  const { hindsight, bankMemories, verifiedIncidents, memoryEvents, latestReflection } = data;

  return (
    <div className="space-y-6">
      {/* Hindsight Connection & Action Header */}
      <section className="rounded-xl bg-[#111A2E] border border-slate-800 p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <BrainCircuit className="w-5 h-5 text-sky-400 shrink-0" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-slate-50">
                Hindsight by Vectorize — Persistent Memory Bank
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span>
                Endpoint: <span className="font-mono text-slate-200">{hindsight.baseUrl}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Bank ID: <span className="font-mono text-slate-200">{hindsight.bankId}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className={hindsight.connected ? "text-emerald-400 font-medium" : "text-amber-400 font-medium"}>
                {hindsight.connected ? `Connected (${hindsight.apiVersion ?? "live"})` : "Not Connected"}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSeedDemo}
              disabled={seeding || !hindsight.connected}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 disabled:opacity-45 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
            >
              {seeding ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <UploadCloud className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
              )}
              <span>Retain Demo Resolutions</span>
            </button>

            <button
              type="button"
              onClick={handleReflect}
              disabled={reflecting || !hindsight.connected}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-45 text-xs font-medium text-white transition-colors whitespace-nowrap"
            >
              {reflecting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>Run Hindsight Reflect</span>
            </button>

            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-xs font-medium text-slate-300 transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {!hindsight.connected && (
          <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-start gap-2.5 text-amber-200">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-medium">Hindsight API is not connected</p>
                <p className="text-amber-300/90 mt-0.5">
                  {hindsight.error ||
                    "Configure HINDSIGHT_API_URL and HINDSIGHT_API_KEY to inspect live retained memories and run Recall/Reflect."}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onNavigateSettings}
              className="px-3.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100 hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Configure Hindsight
            </button>
          </div>
        )}

        {actionMsg && (
          <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
            {actionMsg}
          </div>
        )}
        {reflectError && (
          <div className="rounded-lg border border-red-500/35 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
            {reflectError}
          </div>
        )}
      </section>

      {/* Live Recall Query Tester + Reflect Synthesis */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl bg-[#111A2E] border border-slate-800 p-6 space-y-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              Live Hindsight Recall Query
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Test multi-strategy retrieval (semantic + BM25 + entity graph + temporal) directly against Hindsight
            </p>
          </div>

          <form onSubmit={handleRecallSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={recallQuery}
                onChange={(e) => setRecallQuery(e.target.value)}
                placeholder="e.g., pg-pool connection timeout checkout"
                className="w-full rounded-lg bg-[#0B1120] border border-slate-700 focus:border-sky-500 focus:outline-none pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
              />
            </div>
            <button
              type="submit"
              disabled={recalling || !hindsight.connected}
              className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-45 text-white text-xs font-medium whitespace-nowrap shrink-0"
            >
              {recalling ? "Recalling..." : "Recall"}
            </button>
          </form>

          {recallError && <p className="text-xs text-red-400">{recallError}</p>}

          {recallResults !== null && (
            <div className="space-y-2 pt-2 border-t border-slate-800">
              <p className="text-xs text-slate-400">
                Retrieved{" "}
                <span className="font-mono tabular-nums text-slate-200">
                  {recallResults.length}
                </span>{" "}
                memory match(es)
              </p>
              {recallResults.length === 0 ? (
                <p className="text-xs text-slate-500">No matching memories found in bank.</p>
              ) : (
                <div className="divide-y divide-slate-800/80 max-h-64 overflow-y-auto">
                  {recallResults.map((mem) => (
                    <div key={mem.id} className="py-2.5 space-y-1">
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span className="font-mono text-sky-400">{mem.documentId || mem.type || "memory"}</span>
                        {typeof mem.score === "number" && (
                          <span className="font-mono tabular-nums">Score {mem.score.toFixed(3)}</span>
                        )}
                      </div>
                      <p className="text-xs text-slate-200 leading-relaxed">{mem.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        <section className="rounded-xl bg-[#111A2E] border border-slate-800 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">
                Hindsight Reflect Synthesis
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Cross-incident reasoning over consolidated facts & observations
              </p>
            </div>
            {latestReflection && (
              <span className="font-mono tabular-nums text-xs text-slate-400">
                {new Date(latestReflection.generatedAt).toLocaleTimeString()}
              </span>
            )}
          </div>

          {latestReflection ? (
            <div className="rounded-lg bg-[#0B1120] border border-slate-800 p-4 text-sm text-slate-200 leading-relaxed whitespace-pre-wrap max-h-72 overflow-y-auto">
              {latestReflection.text}
            </div>
          ) : (
            <div className="rounded-lg bg-[#0B1120] border border-slate-800 p-6 text-center text-xs text-slate-400">
              Click "Run Hindsight Reflect" once memories are retained to synthesize recurring patterns across past incidents.
            </div>
          )}
        </section>
      </div>

      {/* Retained Hindsight Memory Units */}
      <section className="rounded-xl bg-[#111A2E] border border-slate-800 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-sky-400" aria-hidden="true" />
            <h3 className="font-display text-base font-semibold text-slate-100">
              Stored Hindsight Memory Units
            </h3>
          </div>
          <span className="font-mono tabular-nums text-xs text-slate-400">
            {bankMemories.length} item(s)
          </span>
        </div>

        {!hindsight.connected ? (
          <div className="p-6 text-sm text-slate-400">
            Live Hindsight memory units will appear here once Hindsight is connected. Below are the verified incident resolutions ready to be retained.
          </div>
        ) : bankMemories.length === 0 ? (
          <div className="p-6 text-sm text-slate-400">
            The Hindsight bank <span className="font-mono text-slate-200">{hindsight.bankId}</span> currently holds 0 memory units. Verify a resolved incident or click "Retain Demo Resolutions" to populate it.
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {bankMemories.map((unit) => (
              <div key={unit.id} className="px-6 py-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sky-400">{unit.factType}</span>
                    {unit.documentId && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-300">{unit.documentId}</span>
                      </>
                    )}
                    {unit.context && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{unit.context}</span>
                      </>
                    )}
                  </div>
                  {unit.occurredStart && (
                    <span className="font-mono tabular-nums">
                      {new Date(unit.occurredStart).toLocaleDateString()}
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-200 leading-relaxed">{unit.text}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Verified Solutions & Real Hindsight API Audit Trail */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl bg-[#111A2E] border border-slate-800 p-6 space-y-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              Verified Incident Solutions
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Only engineer-verified solutions are eligible for Hindsight retention
            </p>
          </div>

          <div className="divide-y divide-slate-800/80">
            {verifiedIncidents.map((inc) => (
              <div key={inc.id} className="py-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-100">
                    <span className="font-mono text-sky-400 mr-2">{inc.id}</span>
                    {inc.title}
                  </span>
                  <span className={inc.retainedInHindsight ? "text-emerald-400" : "text-slate-400"}>
                    {inc.retainedInHindsight ? "Retained in Hindsight" : "Local record"}
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  Root Cause: <span className="text-slate-300">{inc.confirmedRootCause}</span>
                </p>
                <p className="text-xs text-emerald-300/90">
                  Verified Fix: {inc.verifiedResolution}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl bg-[#111A2E] border border-slate-800 p-6 space-y-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              Hindsight Memory Operations Log
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Auditable history of Retain, Recall, and Reflect calls made by the backend
            </p>
          </div>

          {memoryEvents.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">
              No Hindsight operations logged in this session yet. Submit an incident or run Recall/Reflect to observe live events.
            </p>
          ) : (
            <div className="divide-y divide-slate-800/80 max-h-96 overflow-y-auto">
              {memoryEvents.map((ev) => (
                <div key={ev.id} className="py-3 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono uppercase text-sky-400">{ev.operation}</span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span
                        className={
                          ev.status === "success"
                            ? "text-emerald-400"
                            : ev.status === "unavailable"
                              ? "text-amber-400"
                              : "text-red-400"
                        }
                      >
                        {ev.status}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums text-slate-500">
                      {new Date(ev.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="text-slate-200">{ev.summary}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
