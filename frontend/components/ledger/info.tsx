"use client";

import Link from "next/link";
import { useId, useRef, type ReactNode } from "react";
import { EXPLAIN, type ExplainId } from "@/lib/explain";
import { th } from "./ui";

/** An "i" button that explains one thing. Opens on click or tap, closes on Escape or outside click. */
export function Info({ id }: { id: ExplainId }) {
  const e = EXPLAIN[id];
  const popId = useId();
  const button = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLDivElement>(null);

  const place = () => {
    const b = button.current?.getBoundingClientRect();
    const c = card.current;
    if (!b || !c) return;
    if (window.innerWidth < 640) {
      Object.assign(c.style, { left: "12px", right: "12px", top: "auto", bottom: "12px", width: "auto" });
      return;
    }
    const height = c.offsetHeight;
    const below = b.bottom + 8;
    const top = below + height > window.innerHeight - 8 ? Math.max(8, b.top - height - 8) : below;
    const left = Math.min(Math.max(8, b.left - 24), window.innerWidth - c.offsetWidth - 16);
    Object.assign(c.style, { left: `${left}px`, top: `${top}px`, right: "auto", bottom: "auto", width: "" });
    // The card is fixed to the window, so it would drift away from its button on scroll.
    window.addEventListener("scroll", () => c.matches(":popover-open") && c.hidePopover(), { once: true });
  };

  return (
    <span className="inline-flex align-middle">
      <button ref={button} type="button" popoverTarget={popId} aria-label={`Explain: ${e.title}`}
        className="relative inline-flex h-5 w-5 items-center justify-center rounded-full border border-slate-500 font-serif text-xs italic leading-none text-slate-300 after:absolute after:-inset-2.5 hover:border-cyan-300 hover:text-cyan-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300">
        i
      </button>
      <span ref={card} id={popId} popover="auto" role="dialog" aria-label={e.title}
        onToggle={(ev) => ev.newState === "open" && place()}
        className="fixed m-0 max-h-[70vh] w-80 overflow-y-auto whitespace-normal rounded-lg border border-space-600 normal-case tracking-normal bg-space-800 p-4 text-left font-sans text-sm font-normal leading-relaxed text-slate-200 shadow-2xl">
        <strong className="block font-display text-base font-semibold text-white">{e.title}</strong>
        <span className="mt-1.5 block">{e.what}</span>
        <span className="mt-3 block"><b className="font-semibold text-white">Why it matters: </b>{e.why}</span>
        <Link href={`/learn#${id}`} className="mt-3 inline-block font-medium text-cyan-300 underline underline-offset-4">Learn more from the start</Link>
      </span>
    </span>
  );
}

/** Table heading with an optional explanation. */
export function Th({ children, info }: { children: ReactNode; info?: ExplainId }) {
  return (
    <th className={th}>
      <span className="inline-flex items-center gap-1.5">{children}{info && <Info id={info} />}</span>
    </th>
  );
}
