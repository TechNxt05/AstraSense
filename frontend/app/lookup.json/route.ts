import { asteroids, cleared, planets, verdicts } from "@/lib/ledger/objects-server";

export const dynamic = "force-static";

/** A small list of every object with its own page, for the search box. */
export async function GET() {
  const [a, c, p, v] = await Promise.all([asteroids(), cleared(), planets(), verdicts()]);
  return Response.json({
    listed: [...a.new, ...a.rows].map((r) => r[0]),
    cleared: c.rows.map((r) => r[0]),
    open: p.rows.map((r) => r[0]),
    settled: v.rows.map((r) => r[0]),
  });
}
