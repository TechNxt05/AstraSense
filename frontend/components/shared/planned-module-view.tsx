import { Info } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import type { ModuleSummary } from "@/types/api";

interface PlannedModuleViewProps {
  code: string;
  title: string;
  status: ModuleSummary["status"];
  dataset: string;
  objective: string;
  plannedModels: string[];
  metrics: string[];
  scientificNote: string;
}

export function PlannedModuleView({
  code,
  title,
  status,
  dataset,
  objective,
  plannedModels,
  metrics,
  scientificNote,
}: PlannedModuleViewProps) {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="border-b border-space-700/80 pb-4">
        <div className="font-mono text-[11px] uppercase tracking-widest text-cyan-400">
          {code}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">
            {title}
          </h1>
          <StatusBadge status={status} />
        </div>
        <p className="mt-1 text-sm text-slate-400">{objective}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-space-700/80 bg-space-900/80 p-4">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-widest text-slate-300">
            Target Dataset &amp; Provenance
          </h2>
          <p className="mt-2 font-mono text-xs text-cyan-300">{dataset}</p>
          <p className="mt-3 text-xs text-slate-400">{scientificNote}</p>
        </div>

        <div className="rounded-lg border border-space-700/80 bg-space-900/80 p-4">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-widest text-slate-300">
            Planned Architecture &amp; Metrics
          </h2>
          <div className="mt-2 space-y-2 text-xs">
            <div>
              <span className="font-mono text-[11px] text-slate-400">
                Candidate Models:
              </span>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {plannedModels.map((m) => (
                  <span
                    key={m}
                    className="rounded border border-space-600 bg-space-850 px-2 py-0.5 font-mono text-[11px] text-slate-200"
                  >
                    {m}
                  </span>
                ))}
              </div>
            </div>
            <div className="pt-1">
              <span className="font-mono text-[11px] text-slate-400">
                Evaluation Metrics:
              </span>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {metrics.map((m) => (
                  <span
                    key={m}
                    className="rounded border border-space-700 bg-space-950 px-2 py-0.5 font-mono text-[11px] text-cyan-300"
                  >
                    {m}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-lg border border-space-700 bg-space-900/60 p-4 text-xs text-slate-300">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
        <span>
          This module is currently in <strong className="text-white">{status}</strong>{" "}
          status. No datasets, model weights, or predictions are fabricated
          prior to pipeline implementation.
        </span>
      </div>
    </div>
  );
}
