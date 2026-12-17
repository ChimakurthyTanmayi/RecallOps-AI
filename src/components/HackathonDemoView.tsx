import { useState } from "react";
import { AlertTriangle, ArrowRight, BrainCircuit, Database, Loader2, Play } from "lucide-react";
import type { HackathonDemoResult } from "../types.ts";

interface HackathonDemoViewProps {
  hindsightConnected: boolean;
  onNavigateSettings: () => void;
}

export function HackathonDemoView({
  hindsightConnected,
  onNavigateSettings,
}: HackathonDemoViewProps) {
  const [sessionId] = useState(() => `s${Date.now().toString(36)}`);
  const [runningS1, setRunningS1] = useState(false);
  const [runningS2, setRunningS2] = useState(false);
  const [s1Result, setS1Result] = useState<HackathonDemoResult | null>(null);
  const [s2Result, setS2Result] = useState<HackathonDemoResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const runScenario = async (scenario: "without_memory" | "with_memory") => {
    setErrorMsg(null);
    if (scenario === "without_memory") {
      setRunningS1(true);
    } else {
      setRunningS2(true);
    }

    try {
      const res = await fetch("/api/demo/scenario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario, sessionId }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.hindsightError || payload.error || "Demo scenario failed.");
      }
      if (scenario === "without_memory") {
        setS1Result(payload);
      } else {
        setS2Result(payload);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to run demonstration scenario.");
    } finally {
      setRunningS1(false);
      setRunningS2(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Intro Header */}
      <section className="rounded-xl bg-[#111A2E] border border-slate-800 p-6 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-slate-50">
              Interactive Hackathon Demonstration — Persistent AI Memory Proof
            </h2>
            <p className="text-sm text-slate-400 max-w-3xl">
              Compare how RecallOps AI handles a critical database connection pool timeout before and after retaining a verified past incident inside Hindsight by Vectorize.
            </p>
          </div>
          <div className="text-xs shrink-0">
            <span className="text-slate-400 mr-2">Hindsight Status:</span>
            <span className={hindsightConnected ? "text-emerald-400 font-medium" : "text-amber-400 font-medium"}>
              {hindsightConnected ? "Connected (Live API)" : "Not Connected"}
            </span>
          </div>
        </div>

        {!hindsightConnected && (
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-200">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-medium">
                  Hindsight must be connected to run Scenario 2 without mocking memory retrieval
                </p>
                <p className="text-amber-300/90 mt-0.5">
                  Scenario 1 can run Gemini baseline analysis right now, while Scenario 2 requires a live Hindsight endpoint (HINDSIGHT_API_URL + HINDSIGHT_API_KEY, or local Docker on port 8888).
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onNavigateSettings}
              className="px-3.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100 hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Setup Instructions
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            {errorMsg}
          </div>
        )}
      </section>

      {/* Two-Scenario Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Scenario 1 */}
        <section className="rounded-xl bg-[#111A2E] border border-slate-800 p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800">
              <div>
                <p className="text-xs font-medium text-slate-400">Scenario 1</p>
                <h3 className="font-display text-base font-semibold text-slate-100 mt-0.5">
                  Without Previous Memory
                </h3>
              </div>
              <button
                type="button"
                onClick={() => runScenario("without_memory")}
                disabled={runningS1}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-55 text-slate-100 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              >
                {runningS1 ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>Run Scenario 1</span>
              </button>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Submits a database timeout incident against an empty Hindsight memory bank. Gemini inspects the raw error logs with zero historical context.
            </p>

            {s1Result ? (
              <div className="space-y-4 text-xs">
                <div className="rounded-lg bg-[#0B1120] border border-slate-800 p-3.5 space-y-1">
                  <div className="flex items-center justify-between text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <Database className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Hindsight Recall Result</span>
                    </span>
                    <span className="font-mono tabular-nums text-amber-400">0 memories</span>
                  </div>
                  <p className="text-slate-300">
                    {s1Result.analysis?.hindsightStatusMessage}
                  </p>
                </div>

                {s1Result.analysis && (
                  <>
                    <div className="space-y-1">
                      <p className="text-slate-400 font-medium">Baseline Gemini Assessment</p>
                      <p className="text-slate-200 leading-relaxed">{s1Result.analysis.summary}</p>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-slate-400 font-medium">Top Unverified Hypotheses</p>
                      <ul className="space-y-1 list-disc list-inside text-slate-300">
                        {s1Result.analysis.possibleRootCauses.slice(0, 3).map((rc, i) => (
                          <li key={i}>{rc.hypothesis}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-slate-400 font-medium">Baseline Recommendations (No Prior Memory)</p>
                      <ul className="space-y-1.5">
                        {s1Result.analysis.recommendedSolutions.slice(0, 2).map((sol, i) => (
                          <li key={i} className="rounded-lg bg-[#0B1120] border border-slate-800 p-3">
                            <p className="font-medium text-slate-100">{sol.title}</p>
                            <p className="text-slate-400 mt-1">{sol.steps[0]}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="rounded-lg bg-[#0B1120] border border-slate-800 p-6 text-center text-xs text-slate-500">
                Click "Run Scenario 1" to execute cold-start Gemini analysis with 0 Hindsight memories.
              </div>
            )}
          </div>
        </section>

        {/* Scenario 2 */}
        <section className="rounded-xl bg-[#111A2E] border border-slate-800 p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800">
              <div>
                <p className="text-xs font-medium text-sky-400">Scenario 2</p>
                <h3 className="font-display text-base font-semibold text-slate-100 mt-0.5">
                  With Previous Hindsight Memory
                </h3>
              </div>
              <button
                type="button"
                onClick={() => runScenario("with_memory")}
                disabled={runningS2 || !hindsightConnected}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-45 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              >
                {runningS2 ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <BrainCircuit className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>Run Scenario 2</span>
              </button>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Retains a verified Checkout Service pg-pool leak resolution into Hindsight, then submits an Order Service pg-pool timeout, retrieves the prior memory via Recall + Reflect, and generates a memory-grounded Gemini recommendation.
            </p>

            {s2Result ? (
              <div className="space-y-4 text-xs">
                {s2Result.seededIncident && (
                  <div className="rounded-lg bg-[#0B1120] border border-emerald-500/30 p-3.5 space-y-1">
                    <p className="text-emerald-400 font-medium">
                      Step 1 · Retained Verified Resolution ({s2Result.seededIncident.id})
                    </p>
                    <p className="text-slate-300">{s2Result.seededIncident.verifiedResolution}</p>
                  </div>
                )}

                <div className="rounded-lg bg-[#0B1120] border border-sky-500/30 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-sky-300 font-medium">
                    <span>Step 2 · Hindsight Recall Retrieved</span>
                    <span className="font-mono tabular-nums">
                      {s2Result.recalledMemories.length} match(es)
                    </span>
                  </div>
                  {s2Result.recalledMemories.slice(0, 2).map((m) => (
                    <p key={m.id} className="text-slate-200 leading-relaxed">
                      {m.text}
                    </p>
                  ))}
                </div>

                {s2Result.analysis && (
                  <div className="space-y-2">
                    <p className="text-slate-400 font-medium">
                      Step 3 · Memory-Grounded Gemini Recommendations
                    </p>
                    <p className="text-sky-300/90 leading-relaxed">
                      {s2Result.analysis.memoryInfluenceSummary}
                    </p>
                    <ul className="space-y-1.5">
                      {s2Result.analysis.recommendedSolutions.slice(0, 2).map((sol, i) => (
                        <li key={i} className="rounded-lg bg-[#0B1120] border border-slate-800 p-3">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-medium text-slate-100">{sol.title}</p>
                            {sol.groundedInMemory && (
                              <span className="text-emerald-400 font-medium">Memory-Grounded</span>
                            )}
                          </div>
                          <p className="text-slate-300 mt-1">{sol.steps.join(" · ")}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-lg bg-[#0B1120] border border-slate-800 p-6 text-center text-xs text-slate-500">
                {hindsightConnected
                  ? 'Click "Run Scenario 2" to retain, recall, reflect, and observe the improved recommendation.'
                  : "Connect Hindsight first to run live Scenario 2 memory retrieval."}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Explicit Learning Comparison Summary */}
      {s2Result?.comparison && (
        <section className="rounded-xl bg-[#111A2E] border border-slate-800 p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
            <ArrowRight className="w-4 h-4 text-sky-400" aria-hidden="true" />
            <h3 className="font-display text-base font-semibold text-slate-100">
              What Changed With Hindsight Long-Term Memory
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 text-xs">
            <div className="space-y-1.5">
              <p className="text-slate-400 font-medium">What AI Knew Before</p>
              <p className="text-slate-200 leading-relaxed">{s2Result.comparison.whatAiKnewBefore}</p>
            </div>
            <div className="space-y-1.5">
              <p className="text-sky-400 font-medium">What It Remembered</p>
              <p className="text-slate-200 leading-relaxed">{s2Result.comparison.whatItRemembered}</p>
            </div>
            <div className="space-y-1.5">
              <p className="text-emerald-400 font-medium">What It Learned</p>
              <p className="text-slate-200 leading-relaxed">{s2Result.comparison.whatItLearned}</p>
            </div>
            <div className="space-y-1.5">
              <p className="text-slate-100 font-medium">How Recommendation Improved</p>
              <p className="text-slate-200 leading-relaxed">
                {s2Result.comparison.howRecommendationImproved}
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
