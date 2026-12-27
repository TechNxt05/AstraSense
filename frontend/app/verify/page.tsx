"use client";

import { useState } from "react";
import { Info, Th } from "@/components/ledger/info";
import { PageHeader, Panel, td } from "@/components/ledger/ui";
import { num, utc } from "@/lib/ledger/format";
import type { ChainEntry } from "@/lib/ledger/types";

type Result = { entry: ChainEntry; ok: boolean };

async function sha256(data: BufferSource): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
}

export default function VerifyPage() {
  const [results, setResults] = useState<Result[]>([]);
  const [state, setState] = useState<"idle" | "running" | "done" | "error">("idle");

  const run = async () => {
    setState("running");
    setResults([]);
    try {
      const res = await fetch("/ledger/chain.jsonl", { cache: "no-store" });
      if (!res.ok) throw new Error();
      const chain = (await res.text()).trim().split("\n").map((l) => JSON.parse(l) as ChainEntry);
      let prev = "0".repeat(64);
      const out: Result[] = [];
      for (const entry of chain) {
        const file = await fetch(`/ledger/${entry.file}`, { cache: "no-store" });
        const hash = file.ok ? await sha256(await file.arrayBuffer()) : "missing";
        const link = await sha256(new TextEncoder().encode(`${prev}\n${entry.sha256}\n${entry.round_id}`));
        out.push({ entry, ok: hash === entry.sha256 && entry.prev === prev && link === entry.entry });
        prev = entry.entry;
        if (out.length % 20 === 0) setResults([...out]);
      }
      setResults(out);
      setState("done");
    } catch {
      setState("error");
    }
  };

  const bad = results.filter((r) => !r.ok).length;
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <PageHeader title="Verify the ledger">
        <p>
          Don&apos;t take our word for it. Your browser can download every sealed file, compute its fingerprint, and check that it
          matches the chain. Changing one digit in any old prediction would break every link after it.
        </p>
      </PageHeader>
      <Panel title="Check it yourself" info={<Info id="chain" />}>
        <button type="button" onClick={run} disabled={state === "running"}
          className="rounded-md bg-cyan-400 px-4 py-2.5 text-sm font-semibold text-space-950 hover:bg-cyan-300 disabled:opacity-60">
          {state === "running" ? "Checking" : "Check every file now"}
        </button>
        <p className="mt-3 text-sm text-slate-300" role="status">
          {state === "done" && (bad === 0 ? `All ${num(results.length)} sealed rounds are intact.` : `${bad} of ${num(results.length)} rounds do not match their seal.`)}
          {state === "error" && "The ledger didn't download. Check your connection and try again."}
        </p>
        {results.length > 0 && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-space-700"><tr><Th>Round</Th><Th info="prediction">Predictions</Th><Th info="utc">Sealed</Th><Th info="sha256">SHA-256</Th><Th>Check</Th></tr></thead>
              <tbody className="divide-y divide-space-800">
                {[...results].reverse().slice(0, 100).map(({ entry, ok }) => (
                  <tr key={entry.seq}>
                    <td className={td}><a className="text-cyan-300 hover:underline" href={`/ledger/${entry.file}`}>{entry.round_id}</a></td>
                    <td className={td}>{num(entry.n)}</td>
                    <td className={td}>{utc(entry.sealed_at)}</td>
                    <td className={`${td} font-mono text-xs`}>{entry.sha256.slice(0, 16)}…</td>
                    <td className={td}>{ok ? "✓ intact" : "✗ changed"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <Panel title="What this does and doesn't prove" info={<Info id="timestamp" />}>
        <div className="max-w-3xl space-y-3 text-sm leading-relaxed text-slate-300">
          <p>This check proves the files are consistent with each other. It can&apos;t prove when they were written, because someone could rebuild the whole chain.</p>
          <p>Time comes from outside: every nightly update is a public GitHub commit, and the chain&apos;s fingerprint is submitted to OpenTimestamps, which anchors it in the Bitcoin blockchain. The first rounds, sealed before the site went public, only have the time of their first public commit.</p>
        </div>
      </Panel>
    </div>
  );
}
