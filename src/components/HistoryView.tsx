import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { Incident, IncidentStatus, Severity } from "../types.ts";
import { SeverityText, StatusText } from "./StatusIndicators.tsx";

interface HistoryViewProps {
  incidents: Incident[];
  onSelectIncident: (incident: Incident) => void;
}

export function HistoryView({ incidents, onSelectIncident }: HistoryViewProps) {
  const [query, setQuery] = useState("");
  const [severityFilter, setSeverityFilter] = useState<Severity | "All">("All");
  const [statusFilter, setStatusFilter] = useState<IncidentStatus | "All">("All");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return incidents.filter((inc) => {
      if (severityFilter !== "All" && inc.severity !== severityFilter) return false;
      if (statusFilter !== "All" && inc.status !== statusFilter) return false;
      if (!q) return true;
      return (
        inc.id.toLowerCase().includes(q) ||
        inc.title.toLowerCase().includes(q) ||
        inc.affectedService.toLowerCase().includes(q) ||
        inc.description.toLowerCase().includes(q) ||
        (inc.confirmedRootCause ?? "").toLowerCase().includes(q) ||
        (inc.verifiedResolution ?? "").toLowerCase().includes(q)
      );
    });
  }, [incidents, query, severityFilter, statusFilter]);

  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-[#111A2E] border border-slate-800 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by ID, title, service, root cause, or resolution..."
            aria-label="Search incident history"
            className="w-full rounded-lg bg-[#0B1120] border border-slate-700 focus:border-sky-500 focus:outline-none pl-10 pr-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B1120] border border-slate-800">
            {(["All", "Critical", "High", "Medium", "Low"] as const).map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => setSeverityFilter(sev)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  severityFilter === sev
                    ? "bg-sky-600 text-white"
                    : "text-slate-400 hover:text-slate-100"
                }`}
              >
                {sev}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B1120] border border-slate-800">
            {(["All", "Open", "Investigating", "Resolved"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? "bg-slate-700 text-white"
                    : "text-slate-400 hover:text-slate-100"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-[#111A2E] border border-slate-800 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <span>
            Showing <span className="font-mono tabular-nums text-slate-200">{filtered.length}</span> of{" "}
            <span className="font-mono tabular-nums text-slate-200">{incidents.length}</span> incidents
          </span>
          <span>Click any row to open full investigation</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400">
                <th className="py-3 px-5 font-medium">Incident ID</th>
                <th className="py-3 px-4 font-medium">Title & Service</th>
                <th className="py-3 px-4 font-medium">Severity</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Root Cause</th>
                <th className="py-3 px-4 font-medium">Resolution</th>
                <th className="py-3 px-5 font-medium text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400 text-sm">
                    No incidents match the current search or filters.
                  </td>
                </tr>
              ) : (
                filtered.map((inc) => (
                  <tr
                    key={inc.id}
                    onClick={() => onSelectIncident(inc)}
                    className="hover:bg-slate-800/40 cursor-pointer transition-colors align-top"
                  >
                    <td className="py-3.5 px-5 font-mono tabular-nums text-xs text-sky-400 whitespace-nowrap">
                      {inc.id}
                    </td>
                    <td className="py-3.5 px-4 min-w-[200px]">
                      <div className="font-medium text-slate-100">{inc.title}</div>
                      <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-1.5">
                        <span className="font-mono">{inc.affectedService}</span>
                        {inc.isDemo && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-400">Demo Sample</span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <SeverityText severity={inc.severity} />
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusText status={inc.status} />
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-300 max-w-xs">
                      {inc.confirmedRootCause ? (
                        <span className="line-clamp-2">{inc.confirmedRootCause}</span>
                      ) : inc.possibleCause ? (
                        <span className="text-slate-400 line-clamp-2">
                          Possible: {inc.possibleCause}
                        </span>
                      ) : (
                        <span className="text-slate-500">Pending verification</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-300 max-w-xs">
                      {inc.verifiedResolution ? (
                        <span className="line-clamp-2 text-emerald-300/90">
                          {inc.verifiedResolution}
                        </span>
                      ) : (
                        <span className="text-slate-500">Awaiting verified fix</span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 font-mono tabular-nums text-xs text-slate-400 text-right whitespace-nowrap">
                      {new Date(inc.timestamp).toLocaleDateString("en-US", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
