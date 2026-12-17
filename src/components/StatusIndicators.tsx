import { AlertOctagon, AlertTriangle, CheckCircle2, Clock, Info, Search } from "lucide-react";
import type { IncidentStatus, Severity } from "../types.ts";

export function SeverityText({ severity }: { severity: Severity }) {
  const config: Record<Severity, { color: string; Icon: typeof AlertOctagon }> = {
    Critical: { color: "text-red-400", Icon: AlertOctagon },
    High: { color: "text-amber-400", Icon: AlertTriangle },
    Medium: { color: "text-sky-400", Icon: Info },
    Low: { color: "text-slate-400", Icon: Clock },
  };
  const { color, Icon } = config[severity];

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${color}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{severity}</span>
    </span>
  );
}

export function StatusText({ status }: { status: IncidentStatus }) {
  const config: Record<IncidentStatus, { color: string; Icon: typeof CheckCircle2 }> = {
    Resolved: { color: "text-emerald-400", Icon: CheckCircle2 },
    Investigating: { color: "text-sky-400", Icon: Search },
    Open: { color: "text-amber-400", Icon: Clock },
  };
  const { color, Icon } = config[status];

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${color}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
