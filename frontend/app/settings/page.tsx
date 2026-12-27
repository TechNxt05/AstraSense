"use client";

import { API_BASE_URL } from "@/lib/api/client";
import { useHealthQuery } from "@/lib/hooks/use-platform";

export default function SettingsPage() {
  const { data: health, isError } = useHealthQuery();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="border-b border-space-700/80 pb-4">
        <div className="font-mono text-[11px] uppercase tracking-widest text-cyan-400">
          PLATFORM CONFIGURATION
        </div>
        <h1 className="mt-1 font-display text-2xl font-bold text-white">
          Settings & Connectivity
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Runtime environment configuration and backend health diagnostics.
        </p>
      </div>

      <div className="rounded-md border border-space-700 bg-space-900/85 p-4">
        <h2 className="mb-3 font-display text-sm font-semibold text-white">
          API & Environment
        </h2>
        <dl className="space-y-2.5 text-xs">
          <div className="flex items-center justify-between border-b border-space-700/60 pb-2">
            <dt className="text-slate-400">Configured API Base URL</dt>
            <dd className="font-mono text-cyan-300">{API_BASE_URL}</dd>
          </div>
          <div className="flex items-center justify-between border-b border-space-700/60 pb-2">
            <dt className="text-slate-400">Backend Health</dt>
            <dd className="font-mono text-slate-200">
              {isError ? "UNREACHABLE" : health?.status.toUpperCase() ?? "CHECKING"}
            </dd>
          </div>
          <div className="flex items-center justify-between border-b border-space-700/60 pb-2">
            <dt className="text-slate-400">Environment</dt>
            <dd className="font-mono text-slate-200">
              {health?.environment ?? process.env.NEXT_PUBLIC_APP_ENV ?? "LOCAL"}
            </dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-slate-400">Artifacts Directory Present</dt>
            <dd className="font-mono text-slate-200">
              {health ? String(health.artifacts.artifacts_dir_exists) : "—"}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
