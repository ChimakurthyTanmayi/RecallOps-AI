import { useCallback, useEffect, useState } from "react";
import { Menu } from "lucide-react";
import { DashboardView } from "./components/DashboardView.tsx";
import { HackathonDemoView } from "./components/HackathonDemoView.tsx";
import { HistoryView } from "./components/HistoryView.tsx";
import { InvestigationView } from "./components/InvestigationView.tsx";
import { MemoryExplorerView } from "./components/MemoryExplorerView.tsx";
import { NewIncidentView } from "./components/NewIncidentView.tsx";
import { SettingsView } from "./components/SettingsView.tsx";
import { Sidebar, type NavSection } from "./components/Sidebar.tsx";
import type {
  DashboardPayload,
  HealthResponse,
  Incident,
  MemoryExplorerPayload,
} from "./types.ts";

const SECTION_LABELS: Record<NavSection, string> = {
  dashboard: "Dashboard",
  "new-incident": "New Incident",
  investigation: "AI Investigation",
  history: "Incident History",
  memory: "Memory Explorer",
  settings: "Settings",
  demo: "Interactive Memory Demo",
};

export default function App() {
  const [section, setSection] = useState<NavSection>("dashboard");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [memoryData, setMemoryData] = useState<MemoryExplorerPayload | null>(null);

  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);
  const [investigationWarning, setInvestigationWarning] = useState<string | null>(null);

  const [loadingDashboard, setLoadingDashboard] = useState(true);
  const [loadingMemory, setLoadingMemory] = useState(false);

  const fetchHealth = useCallback(async () => {
    try {
      const res = await fetch("/api/health");
      if (res.ok) {
        const data = (await res.json()) as HealthResponse;
        setHealth(data);
      }
    } catch {
      // Handled gracefully by UI health indicators
    }
  }, []);

  const fetchDashboard = useCallback(async () => {
    setLoadingDashboard(true);
    try {
      const res = await fetch("/api/dashboard");
      if (res.ok) {
        const data = (await res.json()) as DashboardPayload;
        setDashboard(data);
      }
    } finally {
      setLoadingDashboard(false);
    }
  }, []);

  const fetchIncidents = useCallback(async () => {
    const res = await fetch("/api/incidents");
    if (res.ok) {
      const data = (await res.json()) as { incidents: Incident[] };
      setIncidents(data.incidents);
      setSelectedIncident((prev) => {
        if (!prev) return data.incidents[0] ?? null;
        return data.incidents.find((i) => i.id === prev.id) ?? data.incidents[0] ?? null;
      });
    }
  }, []);

  const fetchMemoryExplorer = useCallback(async () => {
    setLoadingMemory(true);
    try {
      const res = await fetch("/api/memory");
      if (res.ok) {
        const data = (await res.json()) as MemoryExplorerPayload;
        setMemoryData(data);
      }
    } finally {
      setLoadingMemory(false);
    }
  }, []);

  useEffect(() => {
    void fetchHealth();
    void fetchDashboard();
    void fetchIncidents();
  }, [fetchHealth, fetchDashboard, fetchIncidents]);

  useEffect(() => {
    if (section === "memory") {
      void fetchMemoryExplorer();
    } else if (section === "dashboard") {
      void fetchDashboard();
    } else if (section === "history" || section === "investigation") {
      void fetchIncidents();
    } else if (section === "settings" || section === "demo") {
      void fetchHealth();
    }
  }, [section, fetchDashboard, fetchIncidents, fetchMemoryExplorer, fetchHealth]);

  const handleOpenIncident = (incident: Incident) => {
    setSelectedIncident(incident);
    setInvestigationWarning(null);
    setSection("investigation");
  };

  const handleIncidentSubmitted = (incident: Incident, warning?: string) => {
    setIncidents((prev) => [incident, ...prev]);
    setSelectedIncident(incident);
    setInvestigationWarning(warning ?? null);
    setSection("investigation");
    void fetchDashboard();
  };

  const handleIncidentUpdated = (updated: Incident) => {
    setIncidents((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
    setSelectedIncident(updated);
    void fetchDashboard();
  };

  const handleVerifyPattern = async (patternId: string, status: "confirmed" | "dismissed") => {
    const res = await fetch(`/api/patterns/${encodeURIComponent(patternId)}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await fetchDashboard();
    }
  };

  const openCount = incidents.filter((i) => i.status !== "Resolved").length;
  const hindsightConnected = Boolean(health?.hindsight.connected ?? dashboard?.hindsight.connected);

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex">
      <Sidebar
        activeSection={section}
        onNavigate={setSection}
        hindsightConnected={hindsightConnected}
        openCount={openCount}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb trail left, 1-2 primary actions right */}
        <header className="sticky top-0 z-30 bg-[#0B1120]/95 backdrop-blur border-b border-slate-800/90 px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-slate-800 text-slate-300 hover:text-white"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">RecallOps AI</span>
              <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-slate-50 truncate">
                {SECTION_LABELS[section]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSection("demo")}
              className="hidden sm:inline-flex px-3.5 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
            >
              Memory Demo
            </button>
            <button
              type="button"
              onClick={() => setSection("new-incident")}
              className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              New Incident
            </button>
          </div>
        </header>

        <main className="flex-1 px-6 py-6 max-w-7xl w-full mx-auto">
          {section === "dashboard" && (
            <DashboardView
              data={dashboard}
              loading={loadingDashboard}
              onSelectIncident={handleOpenIncident}
              onNavigate={(target) => setSection(target)}
              onVerifyPattern={handleVerifyPattern}
            />
          )}

          {section === "new-incident" && (
            <NewIncidentView onSubmitted={handleIncidentSubmitted} />
          )}

          {section === "investigation" && (
            <InvestigationView
              incidents={incidents}
              selectedIncident={selectedIncident}
              initialWarning={investigationWarning}
              onSelectIncident={handleOpenIncident}
              onIncidentUpdated={handleIncidentUpdated}
            />
          )}

          {section === "history" && (
            <HistoryView incidents={incidents} onSelectIncident={handleOpenIncident} />
          )}

          {section === "memory" && (
            <MemoryExplorerView
              data={memoryData}
              loading={loadingMemory}
              onRefresh={fetchMemoryExplorer}
              onNavigateSettings={() => setSection("settings")}
            />
          )}

          {section === "demo" && (
            <HackathonDemoView
              hindsightConnected={hindsightConnected}
              onNavigateSettings={() => setSection("settings")}
            />
          )}

          {section === "settings" && (
            <SettingsView
              health={health}
              onRecheck={async () => {
                await Promise.all([fetchHealth(), fetchDashboard()]);
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
}
