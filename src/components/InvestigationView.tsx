import { useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Wrench,
} from "lucide-react";
import type { FeedbackOutcome, Incident } from "../types.ts";
import { SeverityText, StatusText } from "./StatusIndicators.tsx";

interface InvestigationViewProps {
  incidents: Incident[];
  selectedIncident: Incident | null;
  initialWarning?: string | null;
  onSelectIncident: (incident: Incident) => void;
  onIncidentUpdated: (incident: Incident) => void;
}

export function InvestigationView({
  incidents,
  selectedIncident,
  initialWarning,
  onSelectIncident,
  onIncidentUpdated,
}: InvestigationViewProps) {
  const incident = selectedIncident ?? incidents[0] ?? null;

  const [reanalyzing, setReanalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(initialWarning ?? null);

  const [outcome, setOutcome] = useState<FeedbackOutcome>("worked");
  const [confirmedRootCause, setConfirmedRootCause] = useState("");
  const [verifiedResolution, setVerifiedResolution] = useState("");
  const [feedbackNotes, setFeedbackNotes] = useState("");
  const [savingFeedback, setSavingFeedback] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: "success" | "warning" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    setAnalysisError(initialWarning ?? null);
  }, [initialWarning]);

  useEffect(() => {
    if (!incident) return;
    setOutcome(incident.feedbackOutcome ?? "worked");
    setConfirmedRootCause(incident.confirmedRootCause ?? "");
    setVerifiedResolution(incident.verifiedResolution ?? "");
    setFeedbackNotes(incident.feedbackNotes ?? "");
    setFeedbackBanner(null);
  }, [incident?.id]);

  if (!incident) {
    return (
      <div className="rounded-xl bg-[#111A2E] border border-slate-800 p-8 text-center space-y-2">
        <p className="text-slate-200 font-medium">No incident selected</p>
        <p className="text-sm text-slate-400">
          Submit a new incident or choose one from Incident History to begin an investigation.
        </p>
      </div>
    );
  }

  const handleReanalyze = async () => {
    setReanalyzing(true);
    setAnalysisError(null);
    try {
      const res = await fetch(`/api/incidents/${encodeURIComponent(incident.id)}/reanalyze`, {
        method: "POST",
      });
      const payload = await res.json();
      if (payload.incident) {
        onIncidentUpdated(payload.incident);
      }
      if (!res.ok) {
        throw new Error(payload.error || "Failed to analyze incident.");
      }
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : "Failed to analyze incident.");
    } finally {
      setReanalyzing(false);
    }
  };

  const handleFeedbackSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSavingFeedback(true);
    setFeedbackBanner(null);
    try {
      const res = await fetch(`/api/incidents/${encodeURIComponent(incident.id)}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          outcome,
          confirmedRootCause,
          verifiedResolution,
          feedbackNotes,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || "Failed to save engineer feedback.");
      }
      onIncidentUpdated(payload.incident);

      if (payload.retainResult?.attempted) {
        if (payload.retainResult.success) {
          setFeedbackBanner({
            type: "success",
            message: `Verified resolution saved and retained in Hindsight memory (Bank: ${payload.retainResult.bankId}, Document: ${payload.retainResult.documentId}).`,
          });
        } else {
          setFeedbackBanner({
            type: "warning",
            message: `Feedback saved locally, but Hindsight retention did not complete: ${payload.retainResult.error}`,
          });
        }
      } else {
        setFeedbackBanner({
          type: "warning",
          message:
            "Feedback recorded. Because the solution was marked partial or failed, it was NOT stored as a verified resolution in Hindsight memory.",
        });
      }
    } catch (err) {
      setFeedbackBanner({
        type: "error",
        message: err instanceof Error ? err.message : "Failed to save feedback.",
      });
    } finally {
      setSavingFeedback(false);
    }
  };

  const analysis = incident.analysis;
  const recalled = incident.recalledMemories ?? [];

  return (
    <div className="space-y-6">
      {/* Incident Switcher */}
      <div className="rounded-xl bg-[#111A2E] border border-slate-800 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <label htmlFor="incident-selector" className="text-xs font-medium text-slate-400 whitespace-nowrap">
            Active Incident
          </label>
          <select
            id="incident-selector"
            value={incident.id}
            onChange={(e) => {
              const found = incidents.find((i) => i.id === e.target.value);
              if (found) onSelectIncident(found);
            }}
            className="rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100 px-3 py-1.5 max-w-md truncate focus:border-sky-500 focus:outline-none"
          >
            {incidents.map((item) => (
              <option key={item.id} value={item.id}>
                {item.id} — {item.title} ({item.severity})
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={handleReanalyze}
          disabled={reanalyzing}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
        >
          {reanalyzing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{analysis ? "Re-run Hindsight + Gemini" : "Run Hindsight + Gemini"}</span>
        </button>
      </div>

      {analysisError && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-medium">AI analysis could not complete</p>
            <p className="text-xs text-red-300 mt-0.5">{analysisError}</p>
          </div>
        </div>
      )}

      {/* Incident Header & Raw Logs */}
      <section className="rounded-xl bg-[#111A2E] border border-slate-800 p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-400">
              <span className="font-mono text-slate-200">{incident.id}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-300">{incident.affectedService}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {new Date(incident.timestamp).toLocaleString()}
              </span>
              {incident.isDemo && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-400">Demonstration Sample</span>
                </>
              )}
            </div>
            <h2 className="font-display text-xl font-semibold text-slate-50">
              {incident.title}
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
              {incident.description}
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <SeverityText severity={incident.severity} />
            <span aria-hidden="true" className="text-slate-700">|</span>
            <StatusText status={incident.status} />
          </div>
        </div>

        <div className="pt-2">
          <p className="text-xs font-medium text-slate-400 mb-2">Captured Error Logs</p>
          <pre className="rounded-lg bg-[#0B1120] border border-slate-800 p-4 text-xs font-mono text-slate-300 overflow-x-auto leading-relaxed whitespace-pre-wrap">
            {incident.errorLogs || "No error logs attached."}
          </pre>
        </div>
      </section>

      {/* Hindsight Long-Term Memory & Similar Incident Detection */}
      <section className="rounded-xl bg-[#111A2E] border border-slate-800 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <BrainCircuit className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
            <h3 className="font-display text-base font-semibold text-slate-100">
              Hindsight Memory Recall & Similar Incidents
            </h3>
          </div>
          <span className="text-xs text-slate-400">
            {analysis?.hindsightStatusMessage ??
              (recalled.length > 0
                ? `${recalled.length} historical memory match(es) retrieved`
                : "No Hindsight matches retrieved yet")}
          </span>
        </div>

        {analysis && analysis.similarIncidents.length > 0 ? (
          <div className="divide-y divide-slate-800/80">
            {analysis.similarIncidents.map((sim, idx) => (
              <div key={`${sim.title}-${idx}`} className="py-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-medium text-slate-100">
                    {sim.incidentId && (
                      <span className="font-mono text-xs text-sky-400">{sim.incidentId}</span>
                    )}
                    <span>{sim.title}</span>
                  </div>
                  {typeof sim.score === "number" && (
                    <span className="font-mono tabular-nums text-xs text-slate-400">
                      Relevance {(sim.score * 100).toFixed(0)}%
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-1">
                  <div>
                    <p className="text-slate-400 font-medium">Previous Confirmed Root Cause</p>
                    <p className="text-slate-200 mt-1 leading-relaxed">{sim.previousRootCause}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 font-medium">Previously Verified Resolution</p>
                    <p className="text-emerald-300 mt-1 leading-relaxed">{sim.verifiedResolution}</p>
                  </div>
                </div>
                <p className="text-xs text-slate-400 pt-1">
                  Why relevant: <span className="text-slate-300">{sim.relevanceExplanation}</span>
                </p>
              </div>
            ))}
          </div>
        ) : recalled.length > 0 ? (
          <div className="divide-y divide-slate-800/80">
            {recalled.map((mem) => (
              <div key={mem.id} className="py-3 space-y-1">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="font-mono">{mem.documentId || mem.id}</span>
                  {typeof mem.score === "number" && (
                    <span className="font-mono tabular-nums">Score {mem.score.toFixed(3)}</span>
                  )}
                </div>
                <p className="text-sm text-slate-200">{mem.text}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-400 py-2">
            No matching historical incidents were retrieved from Hindsight for this investigation. Gemini analysis below relies strictly on the current incident logs until verified incidents are retained.
          </p>
        )}
      </section>

      {/* Gemini AI Investigation Output */}
      {analysis ? (
        <section className="rounded-xl bg-[#111A2E] border border-slate-800 p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-800">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
              <h3 className="font-display text-base font-semibold text-slate-100">
                Gemini AI Investigation Report
              </h3>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span>Estimated Severity:</span>
              <SeverityText severity={analysis.estimatedSeverity} />
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {new Date(analysis.analyzedAt).toLocaleTimeString()}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-2">
              <h4 className="text-xs font-medium text-slate-400">Technical Summary</h4>
              <p className="text-sm text-slate-200 leading-relaxed">{analysis.summary}</p>
            </div>
            <div className="space-y-2">
              <h4 className="text-xs font-medium text-slate-400">Plain-Language Explanation</h4>
              <p className="text-sm text-slate-300 leading-relaxed">
                {analysis.plainLanguageExplanation}
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800/80 grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-1.5">
              <h4 className="text-xs font-medium text-slate-400">Impact Assessment</h4>
              <p className="text-sm text-slate-300 leading-relaxed">{analysis.impactAssessment}</p>
            </div>
            <div className="space-y-1.5">
              <h4 className="text-xs font-medium text-slate-400">Memory Context Influence</h4>
              <p className="text-sm text-sky-300/90 leading-relaxed">
                {analysis.memoryInfluenceSummary}
              </p>
            </div>
          </div>

          {/* Unverified Root Cause Hypotheses */}
          <div className="pt-4 border-t border-slate-800/80 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-400" aria-hidden="true" />
                <span>Possible Root Causes (Unverified Hypotheses)</span>
              </h4>
              <span className="text-xs text-amber-400">Requires engineer verification</span>
            </div>

            <div className="divide-y divide-slate-800/70">
              {analysis.possibleRootCauses.map((rc, idx) => (
                <div key={idx} className="py-3 space-y-1">
                  <div className="flex items-center justify-between gap-4">
                    <p className="text-sm font-medium text-slate-100">{rc.hypothesis}</p>
                    <span className="text-xs text-slate-400 whitespace-nowrap">
                      {rc.confidence} confidence · Unverified
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Evidence: <span className="text-slate-300">{rc.evidence}</span>
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Troubleshooting Steps & Recommended Solutions */}
          <div className="pt-4 border-t border-slate-800/80 grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-slate-100">Troubleshooting Steps</h4>
              <ol className="space-y-2 text-sm text-slate-300 list-decimal list-inside">
                {analysis.troubleshootingSteps.map((step, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {step}
                  </li>
                ))}
              </ol>
            </div>

            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <Wrench className="w-4 h-4 text-sky-400" aria-hidden="true" />
                <span>Recommended Solutions</span>
              </h4>
              <div className="space-y-4">
                {analysis.recommendedSolutions.map((sol, idx) => (
                  <div key={idx} className="rounded-lg bg-[#0B1120] border border-slate-800 p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-medium text-slate-100">{sol.title}</p>
                      <span className="text-xs text-slate-400">
                        Risk: {sol.riskLevel}
                        {sol.groundedInMemory ? " · Grounded in Hindsight Memory" : ""}
                      </span>
                    </div>
                    <ul className="space-y-1 text-xs text-slate-300 list-disc list-inside">
                      {sol.steps.map((s, sIdx) => (
                        <li key={sIdx} className="leading-relaxed">
                          {s}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="rounded-xl bg-[#111A2E] border border-slate-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              AI Investigation Pending
            </h3>
            <p className="text-sm text-slate-400 mt-1">
              {incident.possibleCause
                ? `Recorded baseline note: ${incident.possibleCause}`
                : "Run Hindsight + Gemini to generate root cause hypotheses and memory-grounded recommendations."}
            </p>
          </div>
          <button
            type="button"
            onClick={handleReanalyze}
            disabled={reanalyzing}
            className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium whitespace-nowrap shrink-0"
          >
            {reanalyzing ? "Running..." : "Analyze Now"}
          </button>
        </section>
      )}

      {/* Engineer Feedback & Verified Memory Retention */}
      <section className="rounded-xl bg-[#111A2E] border border-slate-800 p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-800">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              Engineer Verification & Hindsight Retention
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Only verified working resolutions are retained in Hindsight long-term memory.
            </p>
          </div>
          {incident.retainedInHindsight && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>Retained in Hindsight ({incident.hindsightDocumentId})</span>
            </span>
          )}
        </div>

        {feedbackBanner && (
          <div
            className={`rounded-lg border px-4 py-3 text-sm ${
              feedbackBanner.type === "success"
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                : feedbackBanner.type === "warning"
                  ? "border-amber-500/40 bg-amber-500/10 text-amber-200"
                  : "border-red-500/40 bg-red-500/10 text-red-200"
            }`}
          >
            {feedbackBanner.message}
          </div>
        )}

        <form onSubmit={handleFeedbackSubmit} className="space-y-4">
          <div>
            <span className="block text-xs font-medium text-slate-300 mb-2">
              Recommendation Outcome
            </span>
            <div className="inline-flex flex-wrap gap-1 p-1 rounded-lg bg-[#0B1120] border border-slate-800">
              {(
                [
                  { id: "worked", label: "Solution worked" },
                  { id: "partial", label: "Solution partially worked" },
                  { id: "failed", label: "Solution failed" },
                ] as Array<{ id: FeedbackOutcome; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setOutcome(opt.id)}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    outcome === opt.id
                      ? "bg-sky-600 text-white"
                      : "text-slate-400 hover:text-slate-100"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="confirmed-rc" className="block text-xs font-medium text-slate-300 mb-1.5">
                Confirmed Root Cause
              </label>
              <textarea
                id="confirmed-rc"
                rows={3}
                value={confirmedRootCause}
                onChange={(e) => setConfirmedRootCause(e.target.value)}
                placeholder="Enter the confirmed root cause verified during investigation..."
                className="w-full rounded-lg bg-[#0B1120] border border-slate-700 focus:border-sky-500 focus:outline-none px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500"
              />
            </div>

            <div>
              <label htmlFor="verified-res" className="block text-xs font-medium text-slate-300 mb-1.5">
                Actual Verified Resolution
              </label>
              <textarea
                id="verified-res"
                rows={3}
                value={verifiedResolution}
                onChange={(e) => setVerifiedResolution(e.target.value)}
                placeholder="Enter the exact steps or configuration fix that resolved the incident..."
                className="w-full rounded-lg bg-[#0B1120] border border-slate-700 focus:border-sky-500 focus:outline-none px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="feedback-notes" className="block text-xs font-medium text-slate-300 mb-1.5">
              Engineer Notes (Optional)
            </label>
            <input
              id="feedback-notes"
              type="text"
              value={feedbackNotes}
              onChange={(e) => setFeedbackNotes(e.target.value)}
              placeholder="Post-incident validation notes, metrics recovered, follow-up action items..."
              className="w-full rounded-lg bg-[#0B1120] border border-slate-700 focus:border-sky-500 focus:outline-none px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <span className="text-xs text-slate-400">
              {outcome === "worked"
                ? "Marking as worked will mark the incident Resolved and retain it in Hindsight."
                : "Partial or failed outcomes will NOT be stored as verified solutions in Hindsight."}
            </span>
            <button
              type="submit"
              disabled={savingFeedback}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              {savingFeedback && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>
                {outcome === "worked" ? "Verify & Retain in Hindsight" : "Save Feedback Only"}
              </span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
