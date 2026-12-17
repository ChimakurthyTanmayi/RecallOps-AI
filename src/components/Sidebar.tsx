import {
  BrainCircuit,
  History,
  LayoutDashboard,
  PlusSquare,
  SearchCode,
  Settings,
  X,
} from "lucide-react";

export type NavSection =
  | "dashboard"
  | "new-incident"
  | "investigation"
  | "history"
  | "memory"
  | "settings"
  | "demo";

interface SidebarProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  hindsightConnected: boolean;
  openCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  Icon: typeof LayoutDashboard;
}> = [
  { id: "dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { id: "new-incident", label: "New Incident", Icon: PlusSquare },
  { id: "investigation", label: "AI Investigation", Icon: SearchCode },
  { id: "history", label: "Incident History", Icon: History },
  { id: "memory", label: "Memory Explorer", Icon: BrainCircuit },
  { id: "settings", label: "Settings", Icon: Settings },
];

export function Sidebar({
  activeSection,
  onNavigate,
  hindsightConnected,
  openCount,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleSelect = (id: NavSection) => {
    onNavigate(id);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#0D1424] border-r border-slate-800/90 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="px-5 py-5 border-b border-slate-800/80 flex items-start justify-between gap-2">
          <div>
            <button
              type="button"
              onClick={() => handleSelect("dashboard")}
              className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded"
            >
              <span className="font-display text-lg font-bold tracking-tight text-slate-50 block">
                RecallOps AI
              </span>
              <span className="text-xs text-slate-400 leading-snug block mt-1">
                Every Incident Teaches. Every Response Gets Smarter.
              </span>
            </button>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 text-slate-400 hover:text-slate-100 rounded-md"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main Navigation">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const isActive = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelect(id)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  isActive
                    ? "bg-sky-500/12 text-sky-300 border border-sky-500/25"
                    : "text-slate-300 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent"
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${isActive ? "text-sky-400" : "text-slate-400"}`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{label}</span>
                </span>
                {id === "history" && openCount > 0 && (
                  <span className="font-mono tabular-nums text-xs text-amber-400">
                    {openCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="px-5 py-4 border-t border-slate-800/80 space-y-2.5 text-xs">
          <div className="flex items-center justify-between text-slate-400">
            <span>Memory Engine</span>
            <span className={hindsightConnected ? "text-emerald-400 font-medium" : "text-amber-400 font-medium"}>
              {hindsightConnected ? "Hindsight Ready" : "Setup Needed"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => handleSelect("demo")}
            className={`w-full text-left px-3 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
              activeSection === "demo"
                ? "bg-sky-600/20 border-sky-500/40 text-sky-200"
                : "bg-[#111A2E] border-slate-800 text-slate-200 hover:border-slate-700 hover:bg-slate-800/60"
            }`}
          >
            Interactive Memory Demo
          </button>
        </div>
      </aside>
    </>
  );
}
