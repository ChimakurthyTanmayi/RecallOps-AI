import {
  AlertCircle,
  ArrowRight,
  BrainCircuit,
  Check,
  Database,
  Sparkles,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DashboardPayload, Incident, Severity } from "../types.ts";
import { SeverityText, StatusText } from "./StatusIndicators.tsx";

interface DashboardViewProps {
  data: DashboardPayload | null;
  loading: boolean;
  onSelectIncident: (incident: Incident) => void;
  onNavigate: (section: "new-incident" | "memory" | "settings" | "demo") => void;
  onVerifyPattern: (patternId: string, status: "confirmed" | "dismissed") => Promise<void>;
}

const SEVERITY_COLORS: Record<Severity, string> = {
  Critical: "#EF4444",
  High: "#F59E0B",
  Medium: "#38BDF8",
  Low: "#64748B",
};

export function DashboardView({
  data,
  loading,
  onSelectIncident,
  onNavigate,
  onVerifyPattern,
}: DashboardViewProps) {
  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 rounded-xl bg-[#111A2E] border border-slate-800" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-72 rounded-xl bg-[#111A2E] border border-slate-800" />
          <div className="h-72 rounded-xl bg-[#111A2E] border border-slate-800" />
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-xl bg-[#111A2E] border border-slate-800 p-8 text-center">
        <p className="text-slate-300 text-sm">Unable to load dashboard metrics.</p>
      </div>
    );
  }

  const { metrics, severityDistribution, activityTimeline, recentIncidents, patterns, hindsight, geminiConfigured } =
    data;

  return (
    <div className="space-y-6">
      {/* Integration readiness banner if Gemini or Hindsight needs setup */}
      {(!hindsight.connected || !geminiConfigured) && (
        <div className="rounded-xl bg-[#111A2E] border border-amber-500/30 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1 text-sm">
              <p className="font-medium text-slate-100">
                {!geminiConfigured
                  ? "Gemini API key not detected"
                  : "Hindsight persistent memory is not connected yet"}
              </p>
              <p className="text-slate-400">
                {!geminiConfigured
                  ? "Configure GEMINI_API_KEY in Settings > Secrets to enable AI log analysis."
                  : hindsight.error ||
                    "Set HINDSIGHT_API_URL and HINDSIGHT_API_KEY (or run Hindsight locally on port 8888) to enable live Retain, Recall, and Reflect."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("settings")}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          >
            View Setup Guide
          </button>
        </div>
      )}

      {/* Primary KPI Grid */}
      <section aria-label="Incident Metrics">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="rounded-xl bg-[#111A2E] border border-slate-800 p-5">
            <p className="text-xs font-medium text-slate-400">Total Incidents</p>
            <p className="mt-2 font-mono tabular-nums text-3xl font-semibold text-slate-50">
              {metrics.totalIncidents}
            </p>
            <p className="mt-1.5 text-xs text-slate-400">
              Includes preloaded demonstration samples
            </p>
          </div>

          <div className="rounded-xl bg-[#111A2E] border border-slate-800 p-5">
            <p className="text-xs font-medium text-slate-400">Open Incidents</p>
            <p className="mt-2 font-mono tabular-nums text-3xl font-semibold text-amber-400">
              {metrics.openIncidents}
            </p>
            <p className="mt-1.5 text-xs text-slate-400">
              Active or awaiting engineer verification
            </p>
          </div>

          <div className="rounded-xl bg-[#111A2E] border border-slate-800 p-5">
            <p className="text-xs font-medium text-slate-400">Critical Incidents</p>
            <p className="mt-2 font-mono tabular-nums text-3xl font-semibold text-red-400">
              {metrics.criticalIncidents}
            </p>
            <p className="mt-1.5 text-xs text-slate-400">
              Highest impact severity tier
            </p>
          </div>

          <div className="rounded-xl bg-[#111A2E] border border-slate-800 p-5">
            <p className="text-xs font-medium text-slate-400">Resolved Incidents</p>
            <p className="mt-2 font-mono tabular-nums text-3xl font-semibold text-emerald-400">
              {metrics.resolvedIncidents}
            </p>
            <p className="mt-1.5 text-xs text-slate-400">
              Confirmed root cause and verified fix
            </p>
          </div>
        </div>
      </section>

      {/* Memory Statistics Strip */}
      <section className="rounded-xl bg-[#111A2E] border border-slate-800 p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <BrainCircuit className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-base font-semibold text-slate-100">
              Hindsight Memory Telemetry
            </h2>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="text-slate-400">
              Bank <span className="font-mono text-slate-200">{hindsight.bankId}</span>
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className={hindsight.connected ? "text-emerald-400 font-medium" : "text-amber-400 font-medium"}>
              {hindsight.connected ? "Connected" : "Disconnected"}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-4">
          <div>
            <p className="text-xs text-slate-400">Retained Memory Units</p>
            <p className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-100">
              {metrics.retainedMemoriesCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {hindsight.connected
                ? "Live count from Hindsight bank"
                : "Connect Hindsight to index memories"}
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-400">Verified Resolutions</p>
            <p className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-100">
              {metrics.verifiedResolutionsCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Engineer-confirmed fixes eligible for retention
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-400">Successful Memory Recalls</p>
            <p className="mt-1 font-mono tabular-nums text-2xl font-semibold text-sky-400">
              {metrics.recallHitsCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Investigations enriched by past incidents
            </p>
          </div>
        </div>
      </section>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-[#111A2E] border border-slate-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-100">
                Incident Severity Distribution
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Breakdown across recorded incidents
              </p>
            </div>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={severityDistribution} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                <XAxis
                  dataKey="severity"
                  stroke="#94A3B8"
                  fontSize={12}
                  tickLine={false}
                  axisLine={{ stroke: "#1E293B" }}
                />
                <YAxis
                  allowDecimals={false}
                  stroke="#94A3B8"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  cursor={{ fill: "rgba(56, 189, 248, 0.06)" }}
                  contentStyle={{
                    backgroundColor: "#0F172A",
                    borderColor: "#334155",
                    borderRadius: "8px",
                    fontSize: "12px",
                    color: "#F8FAFC",
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={52}>
                  {severityDistribution.map((entry) => (
                    <Cell key={entry.severity} fill={SEVERITY_COLORS[entry.severity]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl bg-[#111A2E] border border-slate-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-100">
                Incident & Resolution Activity
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Logged incidents vs. verified resolutions over time
              </p>
            </div>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={activityTimeline} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="incFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#38BDF8" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="resFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22C55E" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#22C55E" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                <XAxis
                  dataKey="label"
                  stroke="#94A3B8"
                  fontSize={12}
                  tickLine={false}
                  axisLine={{ stroke: "#1E293B" }}
                />
                <YAxis
                  allowDecimals={false}
                  stroke="#94A3B8"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0F172A",
                    borderColor: "#334155",
                    borderRadius: "8px",
                    fontSize: "12px",
                    color: "#F8FAFC",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="incidents"
                  name="Incidents"
                  stroke="#38BDF8"
                  strokeWidth={2}
                  fill="url(#incFill)"
                />
                <Area
                  type="monotone"
                  dataKey="resolved"
                  name="Resolved"
                  stroke="#22C55E"
                  strokeWidth={2}
                  fill="url(#resFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Incident Pattern Intelligence + Memory Demo Callout */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 rounded-xl bg-[#111A2E] border border-slate-800 p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-800/80">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-100">
                Incident Pattern Intelligence
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Recurring error clusters flagged as potential patterns requiring engineer verification
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("memory")}
              className="text-xs font-medium text-sky-400 hover:text-sky-300 inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>Open Memory Explorer</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {patterns.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">
              No recurring patterns detected yet. Submit and resolve incidents to surface systemic trends.
            </p>
          ) : (
            <div className="divide-y divide-slate-800/80">
              {patterns.map((pat) => (
                <div key={pat.id} className="py-4 flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                      <span className="font-medium text-slate-200 text-sm">{pat.title}</span>
                      <span aria-hidden="true">·</span>
                      <span>{pat.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{pat.occurrences} incident(s)</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{pat.description}</p>
                    <p className="text-xs text-slate-400">
                      Preventive action: <span className="text-slate-300">{pat.suggestedPreventiveAction}</span>
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 pt-1">
                      <span>Services: {pat.affectedServices.join(", ")}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{pat.incidentIds.join(", ")}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          pat.verificationStatus === "confirmed"
                            ? "text-emerald-400 font-medium"
                            : pat.verificationStatus === "dismissed"
                              ? "text-slate-500"
                              : "text-amber-400 font-medium"
                        }
                      >
                        {pat.verificationStatus === "confirmed"
                          ? "Confirmed by Engineer"
                          : pat.verificationStatus === "dismissed"
                            ? "Dismissed"
                            : "Requires Engineer Verification"}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onVerifyPattern(pat.id, "confirmed")}
                      disabled={pat.verificationStatus === "confirmed"}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-700 hover:border-emerald-500/50 hover:bg-emerald-500/10 text-xs font-medium text-slate-200 disabled:opacity-40 transition-colors whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                      <span>Confirm</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onVerifyPattern(pat.id, "dismissed")}
                      disabled={pat.verificationStatus === "dismissed"}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-700 hover:border-slate-600 hover:bg-slate-800 text-xs font-medium text-slate-400 disabled:opacity-40 transition-colors whitespace-nowrap"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Dismiss</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Interactive Hackathon Memory Demonstration Card */}
        <div className="rounded-xl bg-[#111A2E] border border-slate-800 p-5 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sky-400 text-xs font-medium">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>Hackathon Memory Proof</span>
            </div>
            <h2 className="font-display text-lg font-semibold text-slate-50">
              Before vs. After Hindsight Memory
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Run the live two-scenario comparison to see how RecallOps AI responds with zero prior memory versus after retaining a verified database timeout resolution in Hindsight.
            </p>
            <div className="pt-2 space-y-2 text-xs text-slate-400">
              <div className="flex items-center gap-2">
                <Database className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                <span>Scenario 1: Cold start with 0 recalled memories</span>
              </div>
              <div className="flex items-center gap-2">
                <BrainCircuit className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                <span>Scenario 2: Live Retain, Recall & improved Gemini fix</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => onNavigate("demo")}
              className="w-full py-2.5 px-4 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-sm font-medium transition-colors whitespace-nowrap"
            >
              Launch Memory Demo
            </button>
            <button
              type="button"
              onClick={() => onNavigate("new-incident")}
              className="w-full py-2.5 px-4 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-200 text-sm font-medium transition-colors whitespace-nowrap"
            >
              Submit Custom Incident
            </button>
          </div>
        </div>
      </div>

      {/* Recent Incident Activity */}
      <section className="rounded-xl bg-[#111A2E] border border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-100">
              Recent Incident Activity
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Select any incident to inspect AI analysis, similar Hindsight matches, and feedback
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400">
                <th className="py-3 px-5 font-medium">ID</th>
                <th className="py-3 px-4 font-medium">Incident</th>
                <th className="py-3 px-4 font-medium">Service</th>
                <th className="py-3 px-4 font-medium">Severity</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Memory</th>
                <th className="py-3 px-5 font-medium text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-sm">
              {recentIncidents.map((inc) => (
                <tr
                  key={inc.id}
                  onClick={() => onSelectIncident(inc)}
                  className="hover:bg-slate-800/40 cursor-pointer transition-colors"
                >
                  <td className="py-3 px-5 font-mono tabular-nums text-xs text-slate-300 whitespace-nowrap">
                    {inc.id}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-100">{inc.title}</div>
                    {inc.isDemo && (
                      <div className="text-xs text-slate-500 mt-0.5">Demonstration sample</div>
                    )}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-300 whitespace-nowrap">
                    {inc.affectedService}
                  </td>
                  <td className="py-3 px-4">
                    <SeverityText severity={inc.severity} />
                  </td>
                  <td className="py-3 px-4">
                    <StatusText status={inc.status} />
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-400 whitespace-nowrap">
                    {inc.retainedInHindsight ? (
                      <span className="text-emerald-400">Retained</span>
                    ) : inc.recalledMemories && inc.recalledMemories.length > 0 ? (
                      <span className="text-sky-400">{inc.recalledMemories.length} Recalled</span>
                    ) : (
                      <span>Not retained</span>
                    )}
                  </td>
                  <td className="py-3 px-5 font-mono tabular-nums text-xs text-slate-400 text-right whitespace-nowrap">
                    {new Date(inc.timestamp).toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
