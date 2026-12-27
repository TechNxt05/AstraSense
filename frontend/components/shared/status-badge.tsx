import { cn } from "@/lib/utils";
import type { ModuleSummary } from "@/types/api";

interface StatusBadgeProps {
  status: ModuleSummary["status"] | "Online" | "Offline" | "Degraded" | "Checking";
  className?: string;
}

const STATUS_STYLES: Record<StatusBadgeProps["status"], string> = {
  Operational: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  Experimental: "border-cyan-400/40 bg-cyan-400/10 text-cyan-300",
  "In Development": "border-amber-500/40 bg-amber-500/10 text-amber-300",
  Planned: "border-slate-600/60 bg-slate-800/60 text-slate-300",
  Online: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  Offline: "border-red-500/40 bg-red-500/10 text-red-300",
  Degraded: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  Checking: "border-slate-600/60 bg-slate-800/60 text-slate-300",
};

export function StatusBadge({ status, className }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[11px] font-medium tracking-wide uppercase",
        STATUS_STYLES[status],
        className
      )}
    >
      <span
        className={cn("h-1.5 w-1.5 rounded-full", {
          "bg-emerald-400": status === "Operational" || status === "Online",
          "bg-cyan-400": status === "Experimental",
          "bg-amber-400": status === "In Development" || status === "Degraded",
          "bg-slate-400": status === "Planned" || status === "Checking",
          "bg-red-400": status === "Offline",
        })}
      />
      {status}
    </span>
  );
}

export const ModuleStatusBadge = StatusBadge;
