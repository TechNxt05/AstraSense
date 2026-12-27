import Link from "next/link";
import { AlertTriangle, ArrowLeft, Database, Layers, LineChart } from "lucide-react";
import { ModuleStatusBadge } from "@/components/shared/status-badge";
import type { ModuleStatus } from "@/types/api";

interface PlannedModulePageProps {
  title: string;
  subtitle: string;
  status: ModuleStatus;
  dataset: string;
  dataSources: Array<{ label: string; url?: string }>;
  plannedModels: string[];
  metrics: string[];
  plannedFeatures: string[];
  scientificGuardrail: string;
}

export function PlannedModulePage({
  title,
  subtitle,
  status,
  dataset,
  dataSources,
  plannedModels,
  metrics,
  plannedFeatures,
  scientificGuardrail,
}: PlannedModulePageProps) {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-space-700/80 pb-4">
        <div>
          <div className="mb-2 flex items-center gap-2.5">
            <ModuleStatusBadge status={status} />
            <span className="font-mono text-xs text-slate-400">
              MODULE BOUNDARY DEFINED
            </span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">
            {title}
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-300">{subtitle}</p>
        </div>

        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded border border-space-700 bg-space-850 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-400/50 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Overview
        </Link>
      </div>

      {/* Scientific Guardrail */}
      <div className="flex items-start gap-3 rounded-md border border-amber-500/30 bg-amber-500/10 p-4">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
        <div className="text-xs leading-relaxed text-amber-100">
          <span className="font-semibold uppercase tracking-wider text-amber-300">
            Scientific Scope & Status:{" "}
          </span>
          {scientificGuardrail}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-md border border-space-700 bg-space-900/80 p-4">
          <div className="mb-3 flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-cyan-300">
            <Database className="h-4 w-4" />
            Target Dataset & Provenance
          </div>
          <p className="text-sm font-medium text-white">{dataset}</p>
          <ul className="mt-3 space-y-1.5 text-xs text-slate-300">
            {dataSources.map((src) => (
              <li key={src.label} className="flex items-center gap-2">
                <span className="h-1 w-1 rounded-full bg-cyan-400" />
                {src.url ? (
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-cyan-300 underline decoration-cyan-400/40 hover:text-cyan-200"
                  >
                    {src.label}
                  </a>
                ) : (
                  <span>{src.label}</span>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-md border border-space-700 bg-space-900/80 p-4">
          <div className="mb-3 flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-cyan-300">
            <Layers className="h-4 w-4" />
            Planned Model Families
          </div>
          <div className="flex flex-wrap gap-2">
            {plannedModels.map((model) => (
              <span
                key={model}
                className="rounded border border-space-600 bg-space-850 px-2.5 py-1 font-mono text-xs text-slate-200"
              >
                {model}
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-md border border-space-700 bg-space-900/80 p-4">
          <div className="mb-3 flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-cyan-300">
            <LineChart className="h-4 w-4" />
            Evaluation Protocol Metrics
          </div>
          <div className="flex flex-wrap gap-2">
            {metrics.map((metric) => (
              <span
                key={metric}
                className="rounded border border-violet-accent/30 bg-violet-accent/10 px-2.5 py-1 font-mono text-xs text-violet-200"
              >
                {metric}
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-md border border-space-700 bg-space-900/80 p-4">
          <div className="mb-3 font-mono text-xs uppercase tracking-wider text-cyan-300">
            Planned Capabilities (Phase 5+)
          </div>
          <ul className="space-y-1.5 text-xs text-slate-300">
            {plannedFeatures.map((feat) => (
              <li key={feat} className="flex items-start gap-2">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-slate-500" />
                <span>{feat}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
