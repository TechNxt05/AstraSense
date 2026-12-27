import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PageHeader({ title, children }: { title: string; children: ReactNode }) {
  return (
    <header className="max-w-3xl">
      <h1 className="font-display text-2xl font-bold tracking-tight text-white md:text-3xl">{title}</h1>
      <div className="mt-2 text-[15px] leading-relaxed text-slate-300">{children}</div>
    </header>
  );
}

export function Panel({ title, info, note, children, className }: { title?: string; info?: ReactNode; note?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("min-w-0 rounded-lg border border-space-700 bg-space-900/90 p-4 md:p-5", className)}>
      {title && (
        <div className="flex items-center gap-2">
          <h2 className="font-display text-base font-semibold text-white">{title}</h2>
          {info}
        </div>
      )}
      {note && <p className="mt-1 max-w-2xl text-sm text-slate-400">{note}</p>}
      <div className={title ? "mt-4" : undefined}>{children}</div>
    </section>
  );
}

export function Stat({ label, value, info }: { label: string; value: string; info?: ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-2 text-sm text-slate-400">{label}{info}</div>
      <div className="mt-0.5 font-display text-2xl font-semibold text-white">{value}</div>
    </div>
  );
}

export const th = "whitespace-nowrap py-2 pr-4 text-left text-xs font-medium text-slate-400";
export const td = "whitespace-nowrap py-2 pr-4 text-sm text-slate-200 tabular-nums";
export const control =
  "rounded-md border border-space-600 bg-space-850 px-3 py-2 text-sm text-slate-100 focus-visible:border-cyan-400 focus-visible:outline-none";
