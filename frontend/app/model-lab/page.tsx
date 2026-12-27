import { FlaskConical } from "lucide-react";

export default function ModelLabPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="border-b border-space-700/80 pb-4">
        <div className="font-mono text-[11px] uppercase tracking-widest text-cyan-400">
          SHARED INFRASTRUCTURE // PHASE 4
        </div>
        <h1 className="mt-1 font-display text-2xl font-bold text-white">
          Model Laboratory
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Central model registry, architecture metadata, lifecycle tracking, and
          protocol-aware experiment comparison.
        </p>
      </div>

      <div className="rounded-md border border-dashed border-space-700 bg-space-900/60 p-8 text-center">
        <FlaskConical className="mx-auto h-8 w-8 text-cyan-400" />
        <h2 className="mt-3 font-display text-base font-semibold text-white">
          Model Registry Initialized (0 Models Registered)
        </h2>
        <p className="mx-auto mt-1.5 max-w-lg text-xs text-slate-400">
          Models will appear here once Phase 3 & Phase 4 artifact registration
          and SQLite persistence are connected. Models are never compared across
          unrelated datasets or evaluation protocols.
        </p>
      </div>
    </div>
  );
}
