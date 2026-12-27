"use client";

import { useState } from "react";
import {
  Activity,
  AlertTriangle,
  Database,
  FlaskConical,
  LineChart,
  Satellite,
  ShieldAlert,
} from "lucide-react";
import { TelemetryResults, useTelemetryResults } from "@/components/ledger/telemetry-results";
import { Info } from "@/components/ledger/info";
import { API_ENABLED } from "@/lib/api/client";
import { ModuleStatusBadge } from "@/components/shared/status-badge";
import {
  useSpacecraftChannels,
  useSpacecraftDatasetInfo,
} from "@/lib/hooks/use-platform";

type SpacecraftTab =
  | "overview"
  | "telemetry"
  | "detection"
  | "comparison"
  | "results"
  | "channels"
  | "dataset";

const TABS: Array<{ id: SpacecraftTab; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "telemetry", label: "Telemetry Explorer" },
  { id: "detection", label: "Anomaly Detection" },
  { id: "comparison", label: "Model Comparison" },
  { id: "results", label: "Experiment Results" },
  { id: "channels", label: "Channel Analysis" },
  { id: "dataset", label: "Dataset Information" },
];

export default function SpacecraftPage() {
  const [activeTab, setActiveTab] = useState<SpacecraftTab>("overview");
  const [selectedChannel, setSelectedChannel] = useState<string>("C-1");

  const {
    data: datasetInfo,
    isLoading: loadingInfo,
    isError: errorInfo,
  } = useSpacecraftDatasetInfo();
  const { data: channels } = useSpacecraftChannels();

  const { data: results } = useTelemetryResults();
  // The tabs describe the optional backend. Without it, the page is just the results.
  const isResultTab = !API_ENABLED || ["telemetry", "detection", "comparison", "results"].includes(activeTab);

  const selectedMeta = channels?.find((c) => c.channel_id === selectedChannel);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-space-700/80 pb-4">
        <div>
          <div className="mb-2 flex items-center gap-2.5">
            <ModuleStatusBadge status="Experimental" />
            <span className="font-mono text-xs text-slate-400">
              MODULE 01 // NASA SMAP & MSL TELEMANOM
            </span>
          </div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-bold tracking-tight text-white">
              Spacecraft Telemetry Intelligence
            </h1>
            <Info id="telemetry" />
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Can a program notice when a spacecraft reading looks wrong? We
            tested five on real data from a NASA satellite and a Mars rover.
          </p>
        </div>

        {API_ENABLED && <button
          type="button"
          onClick={() => setActiveTab("telemetry")}
          className="inline-flex items-center gap-2 rounded border border-cyan-400/50 bg-cyan-400/15 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-400/25"
        >
          <LineChart className="h-4 w-4" />
          Open Telemetry Explorer
        </button>}
      </div>

      {/* Scientific Limitation Banner */}
      <div className="flex items-start gap-3 rounded-md border border-amber-500/30 bg-amber-500/10 p-3.5">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
        <p className="text-xs leading-relaxed text-amber-100">
          <span className="font-semibold text-amber-300">
            Keep in mind:{" "}
          </span>
          {datasetInfo?.scientific_limitation ??
            "NASA removed the names of the sensors, and these are separate snippets, not a whole spacecraft. This is a practice test and doesn't show that any of these programs could protect a real mission."}
        </p>
      </div>

      {/* Module Tabs */}
      {API_ENABLED && <div className="flex gap-1 overflow-x-auto border-b border-space-700/80 pb-px">
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`whitespace-nowrap border-b-2 px-3.5 py-2 text-xs font-medium transition-colors ${
                active
                  ? "border-cyan-400 text-cyan-300"
                  : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>}

      {errorInfo && (activeTab === "channels" || activeTab === "dataset") && (
        <div className="rounded-md border border-space-700 bg-space-900/90 p-4 text-sm text-slate-300">
          Channel details need the optional FastAPI backend, which isn&apos;t running
          here. The prediction pages don&apos;t depend on it.
        </div>
      )}

      {/* Tab Content */}
      {API_ENABLED && activeTab === "overview" && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-md border border-space-700 bg-space-900/85 p-4">
            <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Dataset
            </div>
            <div className="mt-1 text-sm font-semibold text-white">
              NASA SMAP / MSL
            </div>
            <div className="mt-1 font-mono text-xs text-slate-400">
              {loadingInfo
                ? "Loading..."
                : `${datasetInfo?.total_channels ?? 82} total (${datasetInfo?.smap_channels ?? 55} SMAP, ${datasetInfo?.msl_channels ?? 27} MSL)`}
            </div>
          </div>

          <div className="rounded-md border border-space-700 bg-space-900/85 p-4">
            <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Selected Channel
            </div>
            <div className="mt-1 flex items-center gap-2">
              <select
                value={selectedChannel}
                onChange={(e) => setSelectedChannel(e.target.value)}
                aria-label="Select experimental channel"
                className="rounded border border-space-600 bg-space-850 px-2 py-1 font-mono text-xs text-cyan-300 focus:border-cyan-400 focus:outline-none"
              >
                {(
                  datasetInfo?.baseline_experimental_channels ?? [
                    "C-1",
                    "F-5",
                    "D-16",
                    "M-3",
                    "A-8",
                    "A-9",
                    "T-2",
                  ]
                ).map((ch) => (
                  <option key={ch} value={ch}>
                    {ch}
                  </option>
                ))}
              </select>
              <span className="font-mono text-xs text-slate-400">
                {selectedMeta?.mission ?? "—"}
              </span>
            </div>
            <div className="mt-1.5 text-[11px] text-slate-400">
              {selectedMeta?.quality_note ?? "Colab baseline experimental channel."}
            </div>
          </div>

          <div className="rounded-md border border-space-700 bg-space-900/85 p-4">
            <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Statistical Detectors <Info id="detectors" />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(
                datasetInfo?.available_detectors ?? [
                  "Global Z-score",
                  "Rolling Z-score",
                  "Rolling MAD",
                ]
              ).map((det) => (
                <span
                  key={det}
                  className="rounded border border-space-600 bg-space-850 px-2 py-0.5 font-mono text-[11px] text-slate-200"
                >
                  {det}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-md border border-space-700 bg-space-900/85 p-4">
            <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Artifact Status
            </div>
            <div className="mt-1 font-mono text-sm font-semibold text-amber-300">
              {datasetInfo?.artifacts_loaded ? "LOADED" : "PENDING IMPORT"}
            </div>
            <div className="mt-1 text-[11px] text-slate-400">
              Expected in{" "}
              <code className="text-slate-200">backend/app/artifacts/spacecraft/</code>
            </div>
          </div>
        </div>
      )}

      {activeTab === "channels" && (
        <div className="rounded-md border border-space-700 bg-space-900/85 p-4">
          <div className="mb-3 flex items-center gap-2 font-display text-sm font-semibold text-white">
            <Satellite className="h-4 w-4 text-cyan-400" />
            Experimental Baseline Channels (Colab Cells 1–27)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-space-700 font-mono text-[11px] uppercase text-slate-400">
                <tr>
                  <th className="py-2 pr-4">Channel</th>
                  <th className="py-2 pr-4">Mission</th>
                  <th className="py-2 pr-4">Artifacts</th>
                  <th className="py-2">Diagnostic / Quality Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-space-800">
                {(channels ?? []).map((ch) => (
                  <tr key={ch.channel_id}>
                    <td className="py-2.5 pr-4 font-mono font-semibold text-cyan-300">
                      {ch.channel_id}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-slate-300">
                      {ch.mission}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-slate-400">
                      {ch.has_artifacts ? "Available" : "Pending"}
                    </td>
                    <td className="py-2.5 text-slate-300">
                      {ch.quality_note ? (
                        <span className="inline-flex items-center gap-1.5 text-amber-300">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          {ch.quality_note}
                        </span>
                      ) : (
                        <span className="text-slate-400">
                          No critical distribution warning flagged.
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "dataset" && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-md border border-space-700 bg-space-900/85 p-4">
            <div className="mb-3 flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-cyan-300">
              <Database className="h-4 w-4" />
              Baseline Experiment Configuration
            </div>
            <pre className="overflow-x-auto rounded border border-space-700 bg-space-950 p-3 font-mono text-xs text-slate-300">
              {JSON.stringify(datasetInfo?.baseline_config ?? {}, null, 2)}
            </pre>
          </div>
          <div className="rounded-md border border-space-700 bg-space-900/85 p-4">
            <div className="mb-3 flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-amber-300">
              <AlertTriangle className="h-4 w-4" />
              Known Channel Limitations
            </div>
            <ul className="space-y-2 text-xs text-slate-300">
              {(datasetInfo?.known_channel_limitations ?? []).map((item) => (
                <li
                  key={item.channel_id}
                  className="rounded border border-space-700 bg-space-850 p-2.5"
                >
                  <span className="font-mono font-semibold text-cyan-300">
                    {item.channel_id} ({item.mission}):{" "}
                  </span>
                  {item.limitation}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {isResultTab && results && (
        <TelemetryResults data={results} channel={selectedChannel} onChannel={setSelectedChannel} />
      )}

      {isResultTab && !results && (
        <div className="rounded-md border border-dashed border-space-700 bg-space-900/60 p-8 text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-space-700 bg-space-850 text-cyan-300">
            {activeTab === "telemetry" ? (
              <Activity className="h-5 w-5" />
            ) : (
              <FlaskConical className="h-5 w-5" />
            )}
          </div>
          <h2 className="mt-3 font-display text-base font-semibold text-white">
            No results yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-xl text-sm leading-relaxed text-slate-400">
            Run notebook 05 in Colab, then copy its spacecraft.json into
            frontend/public/data. Real scores will appear here; nothing is made
            up in the meantime.
          </p>
        </div>
      )}
    </div>
  );
}
