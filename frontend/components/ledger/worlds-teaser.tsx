"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { StarMap, lyToZoom, useWorlds } from "./star-map";
import { num } from "@/lib/ledger/format";
import { crossing } from "@/lib/worlds";

const VIEW = { yaw: 300, pitch: 30, zoom: lyToZoom(3600) };

export function WorldsTeaser() {
  const { data } = useWorlds();
  const [n, setN] = useState<number | null>(null);
  useEffect(() => { if (data) setN(data.open.filter((w) => crossing(w, Date.now()) !== null).length); }, [data]);
  return (
    <Link href="/worlds" className="group relative block overflow-hidden rounded-lg border border-space-700 hover:border-cyan-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300">
      <StarMap target={VIEW} filter="all" teaser className="h-72 w-full md:h-80" />
      <span className="absolute inset-x-0 bottom-0 block bg-gradient-to-t from-space-950 via-space-950/80 to-transparent p-4 pt-16 md:p-6 md:pt-20">
        <span className="block font-display text-xl font-semibold text-white md:text-2xl">{n === null ? "Thousands of possible planets, in 3D" : `${num(n)} possible planets are crossing their stars right now`}</span>
        <span className="mt-1 block text-sm font-medium text-cyan-300 group-hover:underline">Fly through them</span>
      </span>
    </Link>
  );
}
