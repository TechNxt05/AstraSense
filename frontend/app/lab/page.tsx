"use client";

import Link from "next/link";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Cpu,
  Database,
  FlaskConical,
  RefreshCw,
  Satellite,
  Server,
} from "lucide-react";
import { ModuleStatusBadge } from "@/components/shared/status-badge";
import {
  useDashboardSummaryQuery,
  useHealthQuery,
} from "@/lib/hooks/use-platform";
import { MODULE_ICON_MAP } from "@/lib/navigation";

export default function LabPage() {
  const {
    data: summary,
    isLoading,
    isError,
    error,
    refetch,
  } = useDashboardSummaryQuery();
  const { data: health } = useHealthQuery();

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-space-700/80 pb-4">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-widest text-cyan-400">
            ASTRA-SENSE LAB
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-white md:text-3xl">
            Research Lab
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Local experiments and planned modules. Needs the optional FastAPI
            backend; the prediction site works without it.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center gap-1.5 rounded border border-space-700 bg-space-850 px-3 py-1.5 font-mono text-xs text-slate-300 hover:border-space-600 hover:text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Sync Status
          </button>
          <Link
            href="/spacecraft"
            className="inline-flex items-center gap-2 rounded border border-cyan-400/50 bg-cyan-400/15 px-3.5 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-400/25"
          >
            <Satellite className="h-3.5 w-3.5" />
            Open Spacecraft Module
          </Link>
        </div>
      </div>

      {/* Backend connectivity / cold-start banner */}
      {isError && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-red-500/40 bg-red-500/10 p-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
            <div>
              <h2 className="text-sm font-semibold text-red-200">
                FastAPI Backend Unreachable
              </h2>
              <p className="mt-0.5 text-xs text-red-200/80">
                Could not connect to the backend API (
                {error instanceof Error ? error.message : "Network error"}). If
                running locally, start Uvicorn on port 8000; if deployed on a
                free tier, the service may be waking from sleep.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => refetch()}
            className="rounded border border-red-400/40 bg-red-500/20 px-3 py-1.5 font-mono text-xs text-red-100 hover:bg-red-500/30"
          >
            Retry Connection
          </button>
        </div>
      )}

      {/* A. Platform Overview Metrics */}
      <section aria-label="Platform metrics">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          {[
            {
              label: "Total Modules",
              value: summary?.metrics.total_modules,
            },
            {
              label: "Active / Exp",
              value: summary?.metrics.implemented_modules,
            },
            {
              label: "Available Models",
              value: summary?.metrics.available_models,
            },
            {
              label: "Datasets",
              value: summary?.metrics.registered_datasets,
            },
            {
              label: "Experiments",
              value: summary?.metrics.experiments_recorded,
            },
            {
              label: "Recent Runs",
              value: summary?.metrics.recent_analysis_runs,
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-md border border-space-700 bg-space-900/85 p-3.5"
            >
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                {stat.label}
              </div>
              {isLoading ? (
                <div className="mt-2 h-7 w-12 animate-pulse rounded bg-space-800" />
              ) : (
                <div className="mt-1 font-mono text-2xl font-semibold text-white">
                  {stat.value ?? "—"}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* B. Scientific Modules */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold tracking-wide text-white">
            Scientific Intelligence Modules
          </h2>
          <span className="font-mono text-[11px] text-slate-400">
            6 INDEPENDENT PIPELINES
          </span>
        </div>

        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-52 animate-pulse rounded-md border border-space-700 bg-space-900/60"
              />
            ))}
          </div>
        ) : summary ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {summary.modules.map((mod) => {
              const Icon = MODULE_ICON_MAP[mod.id] || Activity;
              return (
                <div
                  key={mod.id}
                  className="flex flex-col justify-between rounded-md border border-space-700 bg-space-900/85 p-4 transition-colors hover:border-space-600"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded border border-space-600 bg-space-850 text-cyan-300">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div>
                          <h3 className="font-display text-sm font-semibold text-white">
                            {mod.name}
                          </h3>
                          <div className="font-mono text-[10px] text-slate-400">
                            {mod.dataset}
                          </div>
                        </div>
                      </div>
                      <ModuleStatusBadge status={mod.status} />
                    </div>

                    <p className="mt-3 text-xs leading-relaxed text-slate-300">
                      {mod.objective}
                    </p>

                    <ul className="mt-3 space-y-1">
                      {mod.capabilities.map((cap) => (
                        <li
                          key={cap}
                          className="flex items-center gap-2 text-[11px] text-slate-400"
                        >
                          <span className="h-1 w-1 rounded-full bg-cyan-400/70" />
                          <span>{cap}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-4 border-t border-space-700/70 pt-3">
                    <Link
                      href={mod.route}
                      className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-cyan-300 hover:text-cyan-200"
                    >
                      Open Module
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
      </section>

      {/* C, D, E: System Health + Recent Experiments + Recent Analysis */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* D. System Health */}
        <section className="rounded-md border border-space-700 bg-space-900/85 p-4">
          <div className="mb-3 flex items-center gap-2 font-display text-sm font-semibold text-white">
            <Server className="h-4 w-4 text-cyan-400" />
            System Health
          </div>
          <dl className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between border-b border-space-700/60 pb-2">
              <dt className="text-slate-400">Frontend Shell</dt>
              <dd className="font-mono text-emerald-400">READY</dd>
            </div>
            <div className="flex items-center justify-between border-b border-space-700/60 pb-2">
              <dt className="text-slate-400">Backend API</dt>
              <dd
                className={`font-mono ${
                  health?.status === "healthy"
                    ? "text-emerald-400"
                    : isError
                      ? "text-red-400"
                      : "text-amber-400"
                }`}
              >
                {health ? health.status.toUpperCase() : isError ? "OFFLINE" : "CHECKING"}
              </dd>
            </div>
            <div className="flex items-center justify-between border-b border-space-700/60 pb-2">
              <dt className="text-slate-400">Database (SQLite)</dt>
              <dd className="font-mono text-slate-200">
                {summary?.database_status ?? (health?.database.status || "—")}
              </dd>
            </div>
            <div className="flex items-center justify-between border-b border-space-700/60 pb-2">
              <dt className="text-slate-400">Model Registry</dt>
              <dd className="font-mono text-slate-200">
                {summary?.model_registry_status ?? "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-400">Datasets</dt>
              <dd className="text-right font-mono text-slate-200">
                {summary?.dataset_availability ?? "—"}
              </dd>
            </div>
          </dl>
        </section>

        {/* C & E. Recent Experiments & Analysis */}
        <section className="rounded-md border border-space-700 bg-space-900/85 p-4 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 font-display text-sm font-semibold text-white">
              <FlaskConical className="h-4 w-4 text-cyan-400" />
              Recent Experiments & Analysis Runs
            </div>
            <Link
              href="/experiments"
              className="font-mono text-[11px] text-cyan-300 hover:text-cyan-200"
            >
              View History →
            </Link>
          </div>

          {!summary || summary.recent_experiments.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded border border-dashed border-space-700 bg-space-950/60 px-6 py-10 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-space-700 bg-space-850 text-slate-400">
                <Cpu className="h-5 w-5" />
              </div>
              <h3 className="mt-3 text-sm font-medium text-slate-200">
                No Experiments Recorded Yet
              </h3>
              <p className="mt-1 max-w-md text-xs text-slate-400">
                The SQLite experiment registry is initialized and empty. Import
                your Colab SMAP/MSL artifacts or run an analysis in the
                Spacecraft Intelligence module to record runs.
              </p>
              <Link
                href="/spacecraft"
                className="mt-4 inline-flex items-center gap-2 rounded border border-cyan-400/40 bg-cyan-400/10 px-3.5 py-1.5 font-mono text-xs text-cyan-200 hover:bg-cyan-400/20"
              >
                <Database className="h-3.5 w-3.5" />
                Go to Spacecraft Intelligence
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-xs">
                <thead className="border-b border-space-700 text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">ID</th>
                    <th className="py-2 pr-3">Module</th>
                    <th className="py-2 pr-3">Model</th>
                    <th className="py-2 pr-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-space-800">
                  {summary.recent_experiments.map((exp) => (
                    <tr key={exp.experiment_id}>
                      <td className="py-2 pr-3 text-cyan-300">
                        {exp.experiment_id}
                      </td>
                      <td className="py-2 pr-3">{exp.module}</td>
                      <td className="py-2 pr-3">{exp.model}</td>
                      <td className="py-2 pr-3">{exp.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
